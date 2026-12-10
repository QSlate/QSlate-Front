# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: Sarah, a professional quant analyst.** She works in long desktop sessions on a large screen, comparing many runs and many figures. She wants rigour, reproducibility and density: she imports her own data, writes custom widgets and checks every metric.
- **Secondary: Alex, an intuitive amateur trader.** Alex does not code. He describes a strategy, runs a backtest in one click and needs a low-cognitive-load reading of the result. He is served by guided paths layered on top of the pro tool, not by a separate product.
- Mobile is for checking on runs, not for the analysis itself.

## Product Purpose

QSlate is a "flight simulator for quant finance". It lets people write a trading strategy in Python, backtest it on historical market data and read the results in a customisable Lab. Success means a user moves from intuition to disciplined, evidence-based research: they understand what a run returned, why, and how fragile it is.

## Positioning

QSlate fills the gap between retail tools (TradingView and the like: easy but walled-garden scripting and shallow metrics) and institutional platforms (QuantConnect and the like: powerful but code-only). Its mechanism combines:

- real Python strategies;
- a high-fidelity Rust engine, candle by candle;
- a drag-and-drop widget Lab with a marketplace of community strategies and widgets;
- sandboxed execution.

## Operating Context

- **Core loop:** pick a strategy, a dataset and the capital, launch a run, then read the results.
- **Results:** equity curve, drawdown, monthly returns, trade distribution and the trade log, shown as widgets on dashboards.
- **Users:** keep several dashboards, edit strategies in a Monaco-based editor, browse public datasets and install marketplace items.
- **Language:** the UI is in French, with an English toggle.

## Capabilities and Constraints

- The Lab is a grid of widgets. Every result view, including the equity curve, is a widget that can be added, moved, resized and removed, and users can keep several dashboards.
- No mock data anywhere. A widget with no data shows an empty state, and metrics the backend does not compute are hidden rather than shown as 0.
- **Backend today:** public datasets (AAPL, BTC/USDT, ETH/USDT in 1h and 1d), a summary of run metrics, the equity curve, trades, strategies, dashboards and marketplace items.
- **No backend source yet for:** Monte Carlo, order book, volatility, the AI Builder, exports.
- **Stack:** Next.js 16, React 19, Tailwind v4 and Lightweight Charts. Charts are canvas and need accessible table fallbacks.

## Brand Commitments

- The current QSlate name and logo stay.
- **Binding visual brief from the user:** take inspiration from Apple's Liquid Glass but find a direction of QSlate's own. It must feel modern, clean and professional, as if made by professional UI/UX designers, and must not look AI-generated or "vibe-coded". The 2026-12-10 audit names what read as vibe-coded and is rejected: gradient and glow accents, coloured icon tiles, uniform KPI cards, tiny text and a flat type scale.
- **Regulatory voice (AMF):** QSlate is a technical tool provider, never an investment adviser. Copy never sounds like a recommendation.

## Evidence on Hand

- A real local demo run: RSI Trend on BTC/USDT 1h, capital 10,000, final value 10,044.18, 28 trades, max drawdown 1.41%. It can be captured from the local stack.
- One public marketplace item ("Alpha Breakout Momentum").
- No testimonials, customers or benchmarks: they must not be fabricated.

## Product Principles

1. Evidence over decoration: every pixel on a result screen serves reading a run.
2. Pro first, guided second: density and precision for Sarah, with optional guidance for Alex.
3. The user composes their own Lab: widgets, layouts and dashboards are theirs.
4. Honest numbers: no mock data, no hidden assumptions, the disclaimer is always reachable.

## Accessibility & Inclusion

- WCAG 2.1 AA and the French RGAA.
- Colour-blind mode (blue/orange) paired with +/− and ▲/▼ glyphs and with dashed or solid strokes on charts.
- Keyboard-navigable hidden tables behind charts.
- The AMF risk disclaimer is present on every surface: « Le trading comporte des risques de perte importants. QSlate fournit des outils d'analyse et de simulation (Backtesting) qui ne garantissent en aucun cas des performances futures. »
- Planned: a high-contrast theme and an OpenDyslexic option.
