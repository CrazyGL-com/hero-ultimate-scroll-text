import * as React from 'react';
import CrazyGLWrapper, {
	loadGoogleFont,
	useHeroAnimationFrame,
	useHeroReady,
	useScrollProgress,
	type HeroComponentProps,
} from '@crazygl/core';
import metadata from './metadata.json';
import './style.css';

/* ─────────────────────────────────────────────────────────────────────────
   Ultimate Scroll Text — a polished kinetic typography effect.

   The reference component sits inside a sticky container whose outer
   parent is `300vh` tall. As the user scrolls through that range, the
   scroll-progress 0..1 drives a staggered opacity ramp across each
   atomic token (word, letter, or line). Each token i lights up over
   the window `[i/N, (i+1)/N]` of the progress range.

   Algorithm per atom:
     a_progress = clamp(progress * N - i, 0, 1)
     a_opacity  = smoothstep(0, 1, a_progress)     // soft easing
     a_translateY = (1 - a_progress) * 0.4em        // small lift-in
     a_blur = (1 - a_progress) * 3px                // gentle unblur

   In a CrazyGL hero we use the wrapper's `useScrollProgress(rootRef)`
   to track scroll through the hero element. When the host page
   doesn't scroll (e.g. the gallery render route is a single fixed
   viewport), we optionally drive progress on a time-based sweep so the
   effect remains visible in a static preview.
   ───────────────────────────────────────────────────────────────────── */

const WEIGHT_NAMES: Record<string, string> = {
	'100': '100', '200': '200', '300': '300', '400': '400', '500': '500',
	'600': '600', '700': '700', '800': '800', '900': '900',
};

function makeClickHandler(prop: unknown) {
	return (e: React.MouseEvent) => {
		if (typeof prop === 'function') {
			e.preventDefault();
			(prop as (ev: React.MouseEvent) => void)(e);
			return;
		}
		if (typeof prop === 'string' && prop.length > 0) {
			e.preventDefault();
			if (typeof window !== 'undefined') window.location.href = prop;
		}
	};
}

function smoothstep01(t: number): number {
	const x = Math.max(0, Math.min(1, t));
	return x * x * (3 - 2 * x);
}

type Unit = 'Words' | 'Letters' | 'Lines';

interface UstProps extends HeroComponentProps {
	text?: string;
	ctaLabel?: string;
	onCTAClick?: string | ((e: React.MouseEvent) => void);
	unit?: Unit;
	scrollStart?: number;
	scrollEnd?: number;
	autoplaySeconds?: number;
	ghostEnabled?: boolean;
	ghostOpacity?: number;
	ghostColor?: string;
	textColor?: string;
	textAlign?: 'left' | 'center' | 'right';
	fontSize?: number;
	lineHeight?: number;
	letterSpacing?: number;
	maxWidth?: number;
	wordGap?: number;
	headingFontFamily?: string;
	headingFontWeight?: string | number;
	transparentBackground?: boolean;
	bgColor?: string;
	accentColor?: string;
	accentStrength?: number;
	vignetteStrength?: number;
}

interface TokenSpec {
	kind: 'token' | 'br' | 'space' | 'word-open' | 'word-close';
	text?: string;
	animIndex?: number;
}

function buildTokens(raw: string, unit: Unit): { tokens: TokenSpec[]; total: number } {
	const tokens: TokenSpec[] = [];
	let animCounter = 0;
	const lines = (raw || '').replace(/\r/g, '').split('\n');
	for (let li = 0; li < lines.length; li++) {
		const line = lines[li] ?? '';
		if (unit === 'Words') {
			const words = line.split(/\s+/).filter(Boolean);
			for (let wi = 0; wi < words.length; wi++) {
				tokens.push({ kind: 'token', text: words[wi]!, animIndex: animCounter++ });
				if (wi < words.length - 1) tokens.push({ kind: 'space' });
			}
		} else if (unit === 'Letters') {
			// In Letters mode each character is an inline-block span. Without
			// grouping, the browser would happily break a word in the middle
			// of letters. We wrap each whole word in a `nowrap` span so word
			// integrity is preserved; spaces between words are the only
			// break points.
			const words = line.split(/(\s+)/);
			for (const chunk of words) {
				if (chunk.length === 0) continue;
				if (/^\s+$/.test(chunk)) {
					tokens.push({ kind: 'space' });
					continue;
				}
				tokens.push({ kind: 'word-open' });
				for (const ch of chunk) {
					tokens.push({ kind: 'token', text: ch, animIndex: animCounter++ });
				}
				tokens.push({ kind: 'word-close' });
			}
		} else {
			// Lines: each non-empty line is one animatable atom.
			tokens.push({ kind: 'token', text: line, animIndex: animCounter++ });
		}
		if (li < lines.length - 1) tokens.push({ kind: 'br' });
	}
	return { tokens, total: animCounter };
}

function UltimateScrollTextHero(props: UstProps & { interactivity?: string; scrollStart?: number; scrollEnd?: number }) {
	const {
		rootRef,
		reducedMotion,
		interactivity,
		text = '',
		ctaLabel = '',
		onCTAClick = '',
		unit = 'Words',
		scrollStart = 15,
		scrollEnd = 70,
		autoplaySeconds = 6,
		ghostEnabled = false,
		ghostOpacity = 0.25,
		ghostColor = '#9aa3b8',
		textColor = '#ffffff',
		textAlign = 'left',
		fontSize = 56,
		lineHeight = 1.2,
		letterSpacing = -0.01,
		maxWidth = 900,
		wordGap = 0.25,
		headingFontFamily = 'Inherit',
		headingFontWeight = '600',
		transparentBackground = false,
		bgColor = '#0a0c14',
		accentColor = '#4c7fff',
		accentStrength = 0.35,
		vignetteStrength = 0.35,
	} = props;

	const ctaText = String(ctaLabel || '').trim();
	const showCta = ctaText.length > 0;
	const ctaHandler = React.useMemo(() => makeClickHandler(onCTAClick), [onCTAClick]);
	const weight = WEIGHT_NAMES[String(headingFontWeight)] ?? '600';

	useHeroReady(props);

	React.useEffect(() => {
		if (!headingFontFamily || headingFontFamily === 'Inherit') return;
		try {
			loadGoogleFont(headingFontFamily, {
				weights: ['400', '500', '600', '700', '800', '900'],
			});
		} catch { /* non-fatal */ }
	}, [headingFontFamily]);

	const { tokens, total } = React.useMemo(
		() => buildTokens(String(text || ''), unit as Unit),
		[text, unit],
	);

	// Each animatable token gets a span the rAF loop addresses via a
	// per-index ref. We use a Map<number, HTMLSpanElement> rather than an
	// array because token indices are stable across renders.
	const spanRefsRef = React.useRef<Map<number, HTMLSpanElement>>(new Map());
	const setSpanRef = React.useCallback((idx: number) => (el: HTMLSpanElement | null) => {
		const map = spanRefsRef.current;
		if (el) map.set(idx, el);
		else map.delete(idx);
	}, []);

	// Scroll-driven progress (0..1) through the hero element.
	const scrollProg = useScrollProgress(rootRef);

	// Used only when interactivity === 'none' (one-shot autoplay reveal).
	const autoProgressRef = React.useRef(0);

	useHeroAnimationFrame(rootRef, ({ delta }) => {
		// Strict dispatch: `scroll` follows the window, `none` autoplays.
		// Never both at once.
		let progress: number;
		if (interactivity === 'none') {
			const dur = Math.max(0.5, Number(autoplaySeconds) || 6);
			autoProgressRef.current = Math.min(1, autoProgressRef.current + delta / dur);
			progress = autoProgressRef.current;
		} else {
			const sPct = Math.max(0, Math.min(1, (Number(scrollStart) || 0) / 100));
			const ePct = Math.max(sPct + 1e-3, Math.min(1, (Number(scrollEnd) || 100) / 100));
			progress = Math.max(0, Math.min(1, (scrollProg - sPct) / (ePct - sPct)));
		}
		if (reducedMotion) progress = 1;

		const map = spanRefsRef.current;
		const N = Math.max(1, total);

		// Per-token reveal — bounded soft window. Span = N - 1 + window so
		// the last token reaches t=1 exactly when progress=1; without the
		// `(N - 1 + window)` extension the trailing word stalls at
		// `1/window` and never finishes.
		const window = 1.5;
		const span = N - 1 + window;
		for (const [idx, el] of map) {
			const local = progress * span - idx;
			const t = Math.max(0, Math.min(1, local / window));
			const eased = smoothstep01(t);
			el.style.opacity = eased.toFixed(3);
			el.style.transform = `translateY(${(1 - eased) * 0.4}em)`;
			el.style.filter = `blur(${(1 - eased) * 3}px)`;
		}
	});

	const fallbackFontStack = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
	const resolvedFontStack =
		headingFontFamily && headingFontFamily !== 'Inherit'
			? `"${headingFontFamily}", ${fallbackFontStack}`
			: `var(--crazygl-font-heading, inherit), ${fallbackFontStack}`;

	const baseStyle: React.CSSProperties = {
		fontFamily: resolvedFontStack,
		fontWeight: weight,
		fontSize: `${Math.max(12, Number(fontSize) || 56)}px`,
		lineHeight: Number(lineHeight) || 1.2,
		letterSpacing: `${Number(letterSpacing) || 0}em`,
		textAlign,
		maxWidth: `${Math.max(280, Number(maxWidth) || 900)}px`,
		width: '100%',
		whiteSpace: 'pre-wrap',
		wordSpacing: unit === 'Words' ? `${Number(wordGap) || 0}em` : undefined,
	};

	// Render the tokens. Each animatable token sits in a span that the rAF
	// loop addresses; spaces, <br>s, and word-group brackets are static.
	const renderTokens = (
		tokensList: TokenSpec[],
		colour: string,
		styleOverrides?: React.CSSProperties,
		animated = true,
	) => {
		// We flatten word-open / word-close brackets into per-word wrapper
		// spans by accumulating children until we see the matching close.
		// In Letters mode this keeps a word's per-letter spans together so
		// the word can never break mid-letter.
		const out: React.ReactNode[] = [];
		let wordBuf: React.ReactNode[] | null = null;
		let wordKey = 0;
		const sink = (node: React.ReactNode) => {
			if (wordBuf) wordBuf.push(node);
			else out.push(node);
		};
		for (let i = 0; i < tokensList.length; i++) {
			const tok = tokensList[i]!;
			if (tok.kind === 'word-open') {
				wordBuf = [];
				continue;
			}
			if (tok.kind === 'word-close') {
				if (wordBuf) {
					out.push(
						<span key={`w-${wordKey++}`} className="crazygl-ust-word" style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
							{wordBuf}
						</span>
					);
					wordBuf = null;
				}
				continue;
			}
			if (tok.kind === 'br') { sink(<br key={`br-${i}`} />); continue; }
			if (tok.kind === 'space') { sink(<span key={`sp-${i}`}>{' '}</span>); continue; }
			if (tok.kind === 'token') {
				const idx = tok.animIndex ?? 0;
				const node = animated ? (
					<span
						key={`tok-${i}`}
						ref={setSpanRef(idx)}
						className="crazygl-ust-tok"
						style={{
							display: 'inline-block',
							willChange: 'opacity, transform, filter',
							color: colour,
							opacity: 0,
							transform: 'translateY(0.4em)',
							filter: 'blur(3px)',
							...styleOverrides,
						}}
					>
						{tok.text}
					</span>
				) : (
					<span
						key={`gtok-${i}`}
						className="crazygl-ust-tok-ghost"
						style={{ display: 'inline-block', color: colour, ...styleOverrides }}
					>
						{tok.text}
					</span>
				);
				sink(node);
			}
		}
		return out;
	};

	const stageVars: React.CSSProperties = {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		['--cgl-ust-accent' as any]: accentColor,
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		['--cgl-ust-accent-strength' as any]: accentStrength,
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		['--cgl-ust-vignette' as any]: vignetteStrength,
	};

	const stageStyle: React.CSSProperties = transparentBackground
		? { background: 'transparent' }
		: { background: bgColor };

	return (
		<>
			<crazygl-stage style={{ ...stageStyle, ...stageVars }}>
				{!transparentBackground ? (
					<>
						<div className="crazygl-ust-bloom" aria-hidden="true" />
						<div className="crazygl-ust-vignette" aria-hidden="true" />
					</>
				) : null}
			</crazygl-stage>
			<crazygl-content>
				<div className="crazygl-ust-content" style={{ textAlign }}>
					<div className="crazygl-ust-paragraph-wrap" style={{ position: 'relative' }}>
						{ghostEnabled ? (
							<div
								aria-hidden="true"
								className="crazygl-ust-ghost"
								style={{
									...baseStyle,
									position: 'absolute',
									inset: 0,
									pointerEvents: 'none',
									opacity: Math.max(0, Math.min(1, Number(ghostOpacity) || 0)),
									color: ghostColor,
								}}
							>
								{renderTokens(tokens, ghostColor, undefined, false)}
							</div>
						) : null}
						<crazygl-heading
							class="crazygl-ust-heading"
							role="heading"
							aria-level={1}
							style={{
								...baseStyle,
								color: textColor,
								margin: 0,
								padding: 0,
								position: 'relative',
								zIndex: 1,
							}}
						>
							{renderTokens(tokens, textColor)}
						</crazygl-heading>
					</div>
					{showCta ? (
						<button
							type="button"
							className="crazygl-ust-cta"
							onClick={ctaHandler}
						>
							<span>{ctaText}</span>
							<span aria-hidden="true" className="crazygl-ust-cta-arrow">→</span>
						</button>
					) : null}
				</div>
			</crazygl-content>
		</>
	);
}

export default function UltimateScrollText(props: any) {
	return <CrazyGLWrapper hero={UltimateScrollTextHero} metadata={metadata as any} {...props} />;
}

export { metadata };
