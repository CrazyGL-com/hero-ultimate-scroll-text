<sub>*Hero made by [@ybouane](https://x.com/ybouane).*</sub>
<p align="center">
  <img src="https://crazygl.com/heroes/hero-ultimate-scroll-text/banner-full.png" alt="Ultimate Scroll Text" width="640">
</p>

# @crazygl/hero-ultimate-scroll-text

A long paragraph that reveals as the viewer scrolls — word-by-word, letter-by-letter, or line-by-line — with a soft ghost copy underneath that hints at the next words just before they arrive.

## Demo
[Ultimate Scroll Text](https://crazygl.com/hero/ultimate-scroll-text)

## Install

```bash
npm install @crazygl/hero-ultimate-scroll-text
```

## Usage

```tsx
import UltimateScrollText from '@crazygl/hero-ultimate-scroll-text';

export default function Page() {
  return (
    <UltimateScrollText
      text={'We build calm software for focused teams.\nNo noise. No bloat. Just the work.'}
      unit="Words"
      scrollStart={15}
      scrollEnd={70}
      ghostEnabled
      ctaLabel="Read the manifesto"
      onCTAClick="/manifesto"
    />
  );
}
```

> When used in React you can pass `onCTAClick` either a URL string or a function callback.

## Customise

- **Content** — `text`, `ctaLabel`, `onCTAClick` (url string or function), `unit` (Words / Letters / Lines).
- **Scroll mapping** — `scrollStart`, `scrollEnd` (% of progress the reveal spans), `autoplaySeconds` (time-based sweep when the page doesn't scroll).
- **Ghost layer** — `ghostEnabled`, `ghostOpacity`, `ghostColor`.
- **Type & layout** — `textColor`, `textAlign`, `fontSize`, `lineHeight`, `letterSpacing`, `maxWidth`, `wordGap`, `headingFontFamily`, `headingFontWeight`.
- **Atmosphere** — `accentColor`, `accentStrength`, `vignetteStrength`, `transparentBackground`, `bgColor`.

## Best for

- Editorial / manifesto sections and brand storytelling.
- Long-form landing intros where the copy should feel deliberate.
- Scroll-driven narrative moments between product sections.



This hero is part of [CrazyGL](https://crazygl.com), a collection of production-ready WebGL, canvas, 3D, and typography effects. Every CrazyGL hero ships with an agent-ready `SKILL.md` file that helps developers and coding agents adapt the effect into custom landing pages and interactive experiences.
