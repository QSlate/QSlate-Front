---
name: QSlate
description: Quantitative finance backtesting lab — clear glass panes floating in a black room lit by cold silver light
colors:
  room-black: '#000000'
  ink: '#f4f4f6'
  ink-secondary: 'rgba(235,235,245,0.66)'
  ink-tertiary: 'rgba(235,235,245,0.58)'
  hairline: 'rgba(255,255,255,0.08)'
  hover: 'rgba(255,255,255,0.07)'
  selection: 'rgba(255,255,255,0.12)'
  glass: 'rgba(255,255,255,0.075)'
  glass-dense: 'rgba(28,28,32,0.82)'
  action-white: '#ffffff'
  gain: '#3dd68c'
  loss: '#f2555a'
  gain-cvd: '#4cb2ff'
  loss-cvd: '#ff9f0a'
  brand-blue: '#1e6cf0'
typography:
  display:
    fontFamily: 'Hanken Grotesk, -apple-system, system-ui, sans-serif'
    fontSize: '32px'
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: '-0.025em'
    fontFeature: 'tnum'
  headline:
    fontFamily: 'Hanken Grotesk, -apple-system, system-ui, sans-serif'
    fontSize: '22px'
    fontWeight: 700
    letterSpacing: '-0.02em'
  title:
    fontFamily: 'Hanken Grotesk, -apple-system, system-ui, sans-serif'
    fontSize: '13px'
    fontWeight: 600
  body:
    fontFamily: 'Hanken Grotesk, -apple-system, system-ui, sans-serif'
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: 'tnum'
  label:
    fontFamily: 'Hanken Grotesk, -apple-system, system-ui, sans-serif'
    fontSize: '12px'
    fontWeight: 600
  code:
    fontFamily: 'ui-monospace, SF Mono, Menlo, monospace'
    fontSize: '13px'
    lineHeight: 1.7
rounded:
  widget: '20px'
  sidebar: '24px'
  menu: '18px'
  row: '10px'
  control: '999px'
spacing:
  gap: '10px'
  pad: '14px'
  sidebar: '208px'
components:
  button-primary:
    backgroundColor: '{colors.action-white}'
    textColor: '{colors.room-black}'
    rounded: '{rounded.control}'
    height: '32px'
  button-ghost:
    backgroundColor: '{colors.hover}'
    textColor: '{colors.ink}'
    rounded: '{rounded.control}'
    height: '32px'
  widget:
    backgroundColor: '{colors.glass}'
    textColor: '{colors.ink}'
    rounded: '{rounded.widget}'
    padding: '{spacing.pad}'
  menu:
    backgroundColor: '{colors.glass-dense}'
    rounded: '{rounded.menu}'
    padding: '6px'
---

# Design System: QSlate

## Overview

**Creative North Star: "The Silver Room"**

QSlate is a pro instrument for quants (Sarah first, guided paths for Alex). The interface is a pure black room lit by cold silver light; everything the user works with floats in it as clear glass, inspired by Apple's Liquid Glass but made our own: monochrome, quiet, exact. Data is the only thing allowed to carry colour, and colour only ever means gain or loss.

Dark only. There is no light theme for now (decision of 2026-12-10). This direction replaced the v3 gradient/glow look (#144), which an Impeccable audit scored 8/16 (188 findings). Validated prototypes: Lab, Stratégies, Données, Historique, Market, Réglages (ticket #169).

**Key characteristics:**

- Black ground, silver light, clear glass widgets with soft shadows, no borders.
- One action colour: white. Selection is a white tint, never a hue.
- Hanken Grotesk everywhere, tabular figures; monospace only for code.
- Compact density, 20 px radii, capsule controls.
- Everything in the Lab is a widget, the equity curve included.

## Colors

A monochrome system: black, white and translucent whites. Hue is reserved for P&L.

### Primary

- **Action White** (`#ffffff`): primary buttons (Lancer, Enregistrer, Installer), selected chips. Text on it is black.

### Neutral

- **Room Black** (`#000000`): app background.
- **Ink** (`#f4f4f6`): primary text and figures.
- **Ink Secondary** (`rgba(235,235,245,.66)`): labels, sub-titles, inactive nav.
- **Ink Tertiary** (`rgba(235,235,245,.58)`): captions, axis ticks, counters. Never lower: it is the 4.5:1 floor on glass.
- **Hairline** (`rgba(255,255,255,.08)`): row separators inside widgets only.
- **Hover / Selection** (`rgba(255,255,255,.07)` / `.12`): hover and current item.

### Semantic (data only)

- **Gain** `#3dd68c` / **Loss** `#f2555a`. Colour-blind mode: `#4cb2ff` / `#ff9f0a`, toggled from the sidebar and Réglages.
- **Brand Blue** `#1e6cf0`: only the last diamond of the QSlate logo. Never in UI.

### Named Rules

**The Silver Light Rule.** The background is lit by two radial lights: `rgba(255,255,255,.23)` top right and `rgba(170,185,210,.2)` bottom left, plus the current run's equity curve blurred (18 px, silver `#cdd5e2`, 50 % opacity on Lab, 20 % elsewhere) so the glass has something to refract. No other colour enters the background.

**The P&L Rule.** Green and red appear only on gain/loss values, always paired with ▲ ▼ and a +/− sign.

## Typography

**Font:** Hanken Grotesk (400–700), loaded with `next/font`, `font-feature-settings: "tnum"` on the root so every figure aligns.
**Code font:** `ui-monospace, "SF Mono", Menlo` — the strategy editor only.

### Hierarchy

- **Display** (700, 32 px, -0.025em): the headline value of a widget (e.g. `10 044,18 $`).
- **Headline** (700, 22 px, -0.02em): page / dashboard title in the top bar.
- **Title** (600, 13 px, ink-secondary): widget and panel titles.
- **Body** (400–600, 13–14 px): rows, tables, controls.
- **Label** (500–600, 12 px): sub-info, chips, table headers.

### Named Rules

**The 11 px Floor.** No text below 11 px, including chart ticks and heatmap labels.
**No eyebrows.** No uppercase tracked kicker above a heading.

## Layout

- **Shell:** floating glass sidebar (208 px, 10 px from the viewport edges) + top bar (title, run status line, run composer capsule, Modifier).
- **Lab grid:** 12 columns, 64 px rows, 10 px gap. Widgets declare a width (e.g. Capital 8, Statistiques 4) and a height in rows; edit mode cycles widths.
- **Stratégies:** 196 px list / editor / 244 px panel; the editor fills the viewport height and the right panel can be hidden.
- **Responsive:** under 900 px the sidebar collapses and widgets go full width.

## Elevation & Depth

Depth comes from glass and soft shadow, never from borders or glows.

- **Glass** (widgets, sidebar, composer): `background: rgba(255,255,255,.075); backdrop-filter: blur(22px) saturate(180%); box-shadow: inset 0 1px 0 rgba(255,255,255,.16), inset 0 0 0 .5px rgba(255,255,255,.05), 0 14px 34px rgba(0,0,0,.55), 0 1px 2px rgba(0,0,0,.4)`.
- **Dense glass** (menus, sheets, toasts, focus mode): `rgba(28,28,32,.82)`, `blur(30px) saturate(160%)`, shadow `0 24px 60px rgba(0,0,0,.6)`.

## Shapes

Widgets 20 px, sidebar 24 px, menus 18 px, rows and inner items 10–12 px, controls are capsules (999 px). Chart lines 1.8 px with a veil (gain colour 24 % → 0).

## Components

- **Buttons:** primary white capsule; ghost `hover` fill; danger text in loss colour. Press: `scale(.97)`.
- **Select (custom, no native `<select>`):** capsule trigger with chevron → dense-glass listbox. Keyboard: arrows, Enter, Esc, Tab. The dataset picker lists one row per asset with `1 h` / `1 j` chips (selected chip white).
- **Segmented control:** `hover` track, selected segment `rgba(255,255,255,.16)`.
- **Switch:** white knob, gain colour when on.
- **Widget:** header (title, sub-info, actions: drag, width, remove in edit mode; focus always), body. Focus mode opens it full screen (Esc closes).
- **Capital widget:** scrubbing the curve rewrites the headline value and date. Range: 1 M / 3 M / 6 M / Tout.
- **Tables:** sticky header, sortable columns, numbers right-aligned.
- **Toast:** dense glass, bottom centre, with Annuler for destructive actions.
- **Empty states:** icon, one sentence, one action. Never mock data.

## Do's and Don'ts

**Do**

- Keep colour for P&L only; use white for action and selection.
- Pair every coloured value with ▲ ▼ and +/−; keep an accessible table behind every chart.
- Respect `prefers-reduced-motion`; motion is 150–250 ms ease-out and conveys state.
- Show the AMF disclaimer on every page.
- Check every UI change with `npx impeccable detect <url>` on the rendered, logged-in page: 0 findings.

**Don't**

- Gradient fills or gradient text, glows, ambient colour blobs, cyan/violet accents.
- Coloured icon tiles, uniform KPI card grids, cards inside cards.
- Borders around widgets, `transition-all`, decorative pulses.
- Native `<select>`, emoji icons, text under 11 px.
- A light theme (not planned for now).
