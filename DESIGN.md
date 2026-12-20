---
name: 豫章酒镇
description: A paper-textured Nanchang rice-wine town where cultural learning becomes a one-day investigation.
colors:
  paper: "#f4ead8"
  paper-2: "#efe2c8"
  ink: "#2b2320"
  ink-soft: "#57493f"
  red: "#b5402f"
  red-deep: "#8a3b2c"
  gold: "#c9a15c"
  gold-soft: "#e6cf9a"
  blue: "#35524a"
  blue-2: "#4a7a8c"
  purple: "#6b5b95"
  line: "rgba(43, 35, 32, 0.16)"
typography:
  display:
    fontFamily: "Noto Serif SC, Source Han Serif SC, Songti SC, STSong, SimSun, serif"
    fontSize: "clamp(40px, 7vw, 72px)"
    fontWeight: 700
    lineHeight: 1.16
    letterSpacing: "0.04em"
  headline:
    fontFamily: "Noto Serif SC, Source Han Serif SC, Songti SC, STSong, SimSun, serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "4px"
  title:
    fontFamily: "Noto Serif SC, Source Han Serif SC, Songti SC, STSong, SimSun, serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.6
  body:
    fontFamily: "Noto Serif SC, Source Han Serif SC, Songti SC, STSong, SimSun, serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.9
  label:
    fontFamily: "PingFang SC, Microsoft YaHei, Noto Sans SC, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.8
    letterSpacing: "1px"
rounded:
  xs: "3px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "22px"
  xl: "28px"
components:
  button-primary:
    backgroundColor: "linear-gradient(160deg, {colors.red}, {colors.red-deep})"
    textColor: "#ffffff"
    rounded: "{rounded.xs}"
    padding: "11px 20px"
  button-gold:
    backgroundColor: "linear-gradient(160deg, {colors.gold}, #b08a45)"
    textColor: "#ffffff"
    rounded: "{rounded.xs}"
    padding: "11px 20px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.xs}"
    padding: "11px 20px"
  paper-card:
    backgroundColor: "rgba(255, 250, 239, 0.76)"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "28px 30px"

# Design System: 豫章酒镇

## Overview

**Creative North Star: "A lantern-lit paper town"**

豫章酒镇 extends the established night-town world into a readable, playable cultural-learning surface. Deep brown night, warm paper, rice-wine red, lamp gold, and muted teal keep every route in the same town. The scene is atmospheric at the threshold; the working surface is calm, tactile paper once the visitor starts reading, collecting clues, and making a deduction.

The exploration route is an interactive one-day simulation: three places, nine clues, four deductions, two evidence slots, and a night challenge that changes the daily outcome. Copy sits beside the action that uses it: destination labels beside map doors, field notes beside clues, and evidence beside the hearing response. The page uses the existing typography and texture system rather than introducing a second product shell.

The source of truth is `public/css/style.css` for global tokens and shell, `public/css/exploration.css` for the extension, `public/index.html` for the cross-page art direction, and `PRODUCT.md` for product and evidence boundaries. Review captures live at `.impeccable/review/desktop-preview.jpg` and `.impeccable/review/mobile-preview.jpg`.

**Key Characteristics:**
- Paper field notes over an ink-and-lantern town atmosphere.
- Red is reserved for action, selection, and consequential state.
- Navigation, evidence, and inference remain legible at 1280×900 and 390×844.

## Colors

The palette moves from deep night ink to warm rice-paper surfaces, with red and gold marking attention and muted teal carrying knowledge and progress.

### Primary
- **Rice-wine red** (`{colors.red}`): Primary action, selected navigation, and active evidence.
- **Deep wine red** (`{colors.red-deep}`): Text emphasis, links, focus rings, and consequential responses.

### Secondary
- **Lamp gold** (`{colors.gold}`): Pin borders, rarity, quiet highlights, and warm depth.
- **Soft lamp gold** (`{colors.gold-soft}`): Dark-surface labels and low-contrast accents.

### Tertiary
- **Town teal** (`{colors.blue}`): Knowledge labels, found-clue counts, and progress signals.
- **River blue** (`{colors.blue-2}`): Secondary diary and record notes.
- **Seal purple** (`{colors.purple}`): Player-owned tags and identity markers.

### Neutral
- **Rice paper** (`{colors.paper}`): Default reading and interaction surface.
- **Aged paper** (`{colors.paper-2}`): Secondary panels, responses, and note layers.
- **Ink** (`{colors.ink}`): Primary text and dark map controls.
- **Soft ink** (`{colors.ink-soft}`): Supporting copy and metadata.
- **Ink line** (`{colors.line}`): Quiet dividers and field boundaries.

**The Red-for-Consequence Rule.** Keep red for a choice, a selected state, a meaningful link, or the result of an action; let paper and ink carry routine content.

## Typography

**Display Font:** Noto Serif SC, with Source Han Serif SC, Songti SC, STSong, and SimSun fallbacks  
**Body Font:** The same Chinese serif stack  
**Label/Mono Font:** PingFang SC, Microsoft YaHei, and Noto Sans SC

**Character:** Serif type gives the town its literary, archival voice. Sans-serif labels keep source notes, counts, controls, and evidence metadata compact and scannable.

### Hierarchy
- **Display** (700, `clamp(40px, 7vw, 72px)`, `1.16`): Home and scene-opening statements.
- **Headline** (700, `26px`, `1.4`): Route titles and exploration panel headings.
- **Title** (700, `17px`, `1.6`): Clue, response, and card titles.
- **Body** (400, `14px`, `1.9`): Cultural copy, clue text, and explanatory reading.
- **Label** (400, `12px`, `1.8`, `1px` letter spacing): Sources, counts, status, and secondary controls.

**The Two-Voice Rule.** Use serif for story and decision text; use sans-serif for metadata, sources, counts, and interface instructions.

## Layout

The global shell is a full-height town surface with a fixed grain layer, a shared top bar, and route content inside the existing page grid. Home keeps its cinematic composition; internal routes let the town mist recede behind an orderly paper workspace. Exploration adds a compact instruction strip, a four-cell destination rail, an interactive map with pins, and a scrollable paper panel for the selected place.

The exploration panel uses a 22px desktop inset and an 18px mobile inset. Clues and response choices stack with clear dividers; inference clues become one column below 760px. Destination controls become a two-column grid on mobile, and the panel stops trapping scroll so the 390px viewport can reach every action. Interactive targets retain at least 44px height.

## Elevation & Depth

Depth is a hybrid of tonal paper layers and restrained shadows. The town atmosphere uses gradients, mist, and lamp halos; working surfaces use paper-on-paper separation. Shadows are soft and warm rather than sharp chrome.

### Shadow Vocabulary
- **Ambient card** (`0 10px 30px rgba(43, 35, 32, 0.14)`): Default paper cards and form surfaces.
- **Primary action lift** (`0 6px 18px rgba(181, 64, 47, 0.35)`): Active red actions and selected controls.
- **Map pin lift** (`0 5px 12px rgba(43, 35, 32, 0.24)`): Pins that sit above the map surface.

**The Layered-Paper Rule.** Use background tone, a quiet line, and a small warm shadow before adding borders or ornament.

## Shapes

Most controls use gently squared corners: 3px for buttons and small labels, 8px for compact controls, 12px for panels, and 16px for larger cards. Pills are reserved for tags. Dividers are 1px and low-contrast. Selected evidence uses a red border and paper tint; it does not become a glossy badge.

## Components

### Buttons
- **Shape:** Gently squared, with the 3px button radius.
- **Primary:** Wine-red gradient, white text, `11px 20px` padding, and a small lift on hover.
- **Gold:** Lamp-gold gradient for secondary emphasis.
- **Ghost:** Transparent paper control with ink-soft text and the quiet line border.
- **Hover / Focus:** Hover lifts by 1px or shifts the paper tone. Keyboard focus uses a 3px deep-red outline with a 3px offset.

### Cards / Containers
- **Corner Style:** 12px for exploration panels; 16px for established form and story cards.
- **Background:** Rice paper for reading surfaces, aged paper for responses and secondary notes.
- **Shadow Strategy:** Ambient warm shadow; tonal layering does most of the work.
- **Border:** 1px ink line when a field boundary is needed.
- **Internal Padding:** 16px for compact notes, 22px for exploration panels, 28–30px for form cards.

### Navigation
- **Style:** Dark town bar with serif brand mark and compact route links.
- **Default / Hover / Active:** Muted paper text by default, white text on a translucent hover, wine-red active route with a soft red shadow.
- **Mobile:** Links remain 44px high and wrap as a compact row; the exploration destination rail becomes a two-column grid.

### Signature Components
- **Map pin:** Ink paper tab with a gold border, small gold metadata, and deep-red current state.
- **Field note response:** Aged-paper reveal block that places the discovered text immediately beside the action that found it.
- **Inference board:** Aged-paper deduction surface with selectable clue tiles and deep-red pressed state.
- **Hearing response:** Stacked paper choices with title and supporting line; available evidence appears above the choices.

## Do's and Don'ts

### Do:
- **Do** keep the paper, ink, wine red, lamp gold, and town teal tokens as the source of truth in `public/css/style.css`.
- **Do** place explanatory copy beside the action it supports.
- **Do** make selected, found, and consequential states visible through deep red plus a tonal paper shift.
- **Do** preserve the 44px interaction target and the mobile stacking behavior in `public/css/exploration.css`.
- **Do** keep cultural source labels and fictional story text visually distinct through the serif/sans pairing.

### Don't:
- **Don't** introduce a separate dashboard chrome or a new palette for the exploration route.
- **Don't** use red as a general decoration or fill routine surfaces with saturated color.
- **Don't** turn evidence, inference, or hearing choices into dense tables that hide the next action.
- **Don't** add motion that changes reading order or breaks the reduced-motion behavior already defined in the CSS.

