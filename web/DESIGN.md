---
name: Poola
description: Split anything with anyone. Sky & Lime, played straight at a Revolut/Monzo/Linear finish.
colors:
  sky-top: "#2f86ee"
  sky-mid: "#6fb3f8"
  sky-low: "#d6ebff"
  ink: "#0f2418"
  ink-soft: "#3b4d42"
  ink-mute: "#66756b"
  lime: "#c6f135"
  paper: "#ffffff"
  paper-2: "#f4f7f3"
  line: "#e2e8e1"
  line-strong: "#cfd8cd"
  due: "#c2410c"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(2.9rem, 7.2vw, 6rem)"
    fontWeight: 800
    lineHeight: 0.94
    letterSpacing: "-0.04em"
    fontVariation: "opsz auto"
  headline:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(2.4rem, 5.4vw, 4.5rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.75rem, 3vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title-sm:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.15rem, 1.7vw, 1.4rem)"
    fontWeight: 700
    lineHeight: 1.375
    letterSpacing: "-0.015em"
  body-lg:
    fontFamily: "Geist, Helvetica Neue, Arial, sans-serif"
    fontSize: "19px"
    fontWeight: 400
    lineHeight: 1.625
  body:
    fontFamily: "Geist, Helvetica Neue, Arial, sans-serif"
    fontSize: "16.5px"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Geist, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.25
  amount:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  reference:
    fontFamily: "Geist Mono, ui-monospace, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 500
rounded:
  row: "16px"
  card: "22px"
  card-lg: "24px"
  panel: "22px"
  panel-sm: "30px"
  step-panel: "28px"
  pill: "9999px"
spacing:
  page-inset: "8px"
  page-inset-sm: "12px"
  gutter: "16px"
  gutter-sm: "32px"
  section: "96px"
  section-sm: "128px"
  container: "1240px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.lime}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  button-primary-sm:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.lime}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "40px"
  button-primary-done:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
  button-secondary:
    backgroundColor: "rgba(255,255,255,0.85)"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  pill-paid:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "28px"
    width: "62px"
  pill-owes:
    textColor: "{colors.due}"
    rounded: "{rounded.pill}"
    height: "28px"
    width: "62px"
  product-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
  segmented-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.lime}"
    rounded: "{rounded.pill}"
    height: "32px"
  step-number:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    size: "40px"
---

# Design System: Poola

## Overview

**Creative North Star: "Sky & Lime"**

The category standard played straight, at a fintech finish. A clear daytime sky (deep blue fading to haze over a rendered cloud bank) sits as an inset rounded panel on white paper; forest ink carries every word; a single acid lime means one thing only, settled or go. Nothing is ironic or illustrated: the product is shown through a few real product moments rendered as white cards, and everything else is explained in plain, direct copy carried by a strong display type hierarchy.

Density is generous. Sections breathe on 96 to 128px of vertical space, headlines are big and tightly tracked, and body copy is short and measured to 44 to 62 characters. Demo product UI appears only where it explains the product (the hero stage and How it works); every other section is text only. The page stays plain enough for anyone to understand at a glance.

Confirmed rejections: no people photography, no illustrations, no stock imagery, no receipts, no eyebrow labels above headings.

**Key Characteristics:**
- Inset rounded panels (sky, forest ink) floating on a white page with an 8px/12px inset.
- Forest ink for all type and primary buttons; lime as a settled/go fill, never as text on a light ground.
- One tilted lime highlight block per section headline, at most.
- White product cards with soft, long, low-opacity offset shadows and a 5% ink hairline ring.
- Bricolage Grotesque extrabold display at -0.04em, Geist body, tabular figures for every amount.
- Motion is rare and earned: the PAID pill lands once, reminder text cross-fades on tone change.

## Colors

A cool daytime sky, a dark forest ink and one acid lime, on white paper with faintly green-grey neutrals.

### Primary
- **Forest Ink** (ink): all type, primary button fill, the step-number discs, the active segment of every segmented control, progress fills, and the one dark band (Groups). It is the page's voice.

### Secondary
- **Acid Lime** (lime): a fill meaning settled or go. The PAID pill, the primary button's label (lime on ink), the done state of the early-access button (ink on lime), one tilted highlight block behind a headline phrase, text selection, and check icons on the ink band.

### Tertiary
- **Deep Sky** (sky-top), **Mid Sky** (sky-mid), **Haze** (sky-low): only as the vertical gradient of the inset sky panels (hero and final CTA), resolving to paper at the bottom of the hero. Haze also tints the How it works step panels (Haze to #eef6ff). Deep Sky is the browser theme colour.
- **Due Rust** (due): the "Owes" status only, as text with a 30% rust ring. Never a fill, never decorative.

### Neutral
- **Paper** (paper): page ground and product cards.
- **Paper Tint** (paper-2): inset rows inside cards, segmented-control tracks, chat bubble, progress track, FAQ toggle disc at rest.
- **Ink Soft** (ink-soft): supporting body copy and secondary card text.
- **Ink Mute** (ink-mute): meta lines, timestamps, captions. Holds 4.5:1 on Paper Tint only just; do not put it on anything darker.
- **Hairline** (line) and **Hairline Strong** (line-strong): dividers, FAQ rules, neutral pill rings, the dashed "next reminder" box.

### Named Rules
**The Lime Means Settled Rule.** Lime is a fill that means settled or go. It appears as text or icon colour only on Forest Ink (button labels, active segments, checks on the dark band); it is never text on white or sky (1.3:1). The wordmark's full stop is the one exception and carries a 1.5px ink stroke.

**The One Highlight Rule.** A section headline may carry one lime highlight block behind its closing phrase, and no more. Sections without a payoff phrase (FAQ) carry none.

**The Ink Everywhere Rule.** Type is Forest Ink or its two tints. There is no blue text, no grey-blue, no coloured links.

## Typography

**Display Font:** Bricolage Grotesque, optical-size axis enabled (with Helvetica Neue, Arial)
**Body Font:** Geist (with Helvetica Neue, Arial)
**Label/Mono Font:** Geist Mono, only for reference-style IDs and short links (`poola.app/s/2K9F4`)

**Character:** A chunky, slightly quirky grotesque, set extrabold and tight, does all the shouting; a neutral, precise sans does all the explaining.

### Hierarchy
- **Display** (800, clamp(2.9rem, 7.2vw, 6rem), 0.94): the hero h1 only, max 12ch, centred, balanced. The final CTA h2 runs a slightly smaller sibling (clamp(2.6rem, 6vw, 5rem), 0.96).
- **Headline** (800, clamp(2.4rem, 5.4vw, 4.5rem), 0.98, -0.04em): every section h2, balanced.
- **Title** (700, clamp(1.75rem, 3vw, 2.5rem), 1.05, -0.03em): How it works step h3, max 18ch. Groups feature h3 runs clamp(1.5rem, 2.2vw, 1.9rem). FAQ questions run clamp(1.15rem, 1.7vw, 1.4rem).
- **Body large** (400, 17px mobile / 18 to 19px sm+, relaxed): section intros, max 40 to 52ch.
- **Body** (400, 16 to 16.5px, relaxed): step and FAQ answers, max 50 to 62ch, in Ink Soft.
- **Label** (500 to 600, 12 to 15px): nav links, buttons, reassurance ticks, captions.
- **Amount** (Bricolage 800, tabular): headline figures inside cards (20 to 44px, -0.02 to -0.03em). Inline amounts use Geist semibold with tabular figures.

### Named Rules
**The Tabular Naira Rule.** Every amount uses tabular figures and the ₦ sign. Amounts are never set in mono.

**The Mono Is For IDs Rule.** Geist Mono appears only on reference-style links and IDs, never on prices, labels or headings.

**The No Eyebrow Rule.** Nothing sits above a heading: no kickers, no small-caps labels, no numbered overlines. Status chips (Groups "Later") sit below their title.

## Layout

A single centred column, max 1240px, with 16px gutters on mobile and 32px from sm (640px). Plain sections (How it works, FAQ, footer) sit directly on the paper; panel sections (hero, Groups, final CTA) are full-bleed inset panels with an 8px page inset (12px from sm), so the white page shows as a frame around each.

Vertical rhythm: sections pad 96px top and bottom on mobile, 128px from sm. Within a section, intro to content is 64 to 80px; How it works steps stack 64px apart (96px sm+).

Responsive changes:
- **md (768px):** the pill nav appears in the hero; below it, a round menu button opens a dropdown panel. Footer goes three columns.
- **lg (1024px):** How it works rows become two columns and alternate text/visual sides; Groups intro becomes a 1.15fr/1fr split and its features go 3-up; the facts strip goes 3-up; FAQ becomes a sticky 0.8fr heading column beside a 1.2fr accordion.
- **xl (1280px):** the hero product stage becomes three columns (1fr / 1.25fr / 1fr), with the tab card tilted -3deg and dropped 56px, and the reminder card tilted 2.5deg and dropped 40px. Below xl the tab card is hidden and the split and reminder cards stack centred (max 440px / 400px), with the "Example" caption moved above them.

## Elevation & Depth

A hybrid: panels are flat colour fields; product cards lift off them with soft, long, ink-tinted offset shadows that read as daylight, never as hard edges. Depth always comes from a blurred, negatively spread shadow plus a 5% ink ring, never a border.

### Shadow Vocabulary
- **Hero card** (`0 40px 80px -36px rgba(15,36,24,0.55), 0 2px 8px -2px rgba(15,36,24,0.08)`): the largest product card (the split).
- **Card** (`0 30px 60px -30px rgba(15,36,24,0.45), 0 2px 6px -2px rgba(15,36,24,0.08)`): secondary hero cards.
- **Step card** (`0 24px 50px -28px rgba(15,36,24,0.4), 0 1px 3px rgba(15,36,24,0.06)`): cards inside How it works panels.
- **Menu** (`0 24px 50px -20px rgba(15,36,24,0.45)`): the mobile nav dropdown.
- **Button** (`0 10px 24px -12px rgba(15,36,24,0.7)`, hover `0 14px 28px -12px rgba(15,36,24,0.75)`): primary button.

### Named Rules
**The Soft Daylight Rule.** Shadows are ink-tinted, long and diffuse with negative spread. No hard offset shadows, no grey shadows, no glows.

## Shapes

Everything is round. Pills for every button, chip, status and segmented control; generous radii for containers, stepping down as they nest (panel 22/30px, step panel 28px, card 20 to 24px, inner row 16px, small check box 6px). The lime highlight block is a soft-cornered rectangle (0.16em radius) rotated -1.5deg behind its phrase, overhanging by 0.08em each side. Tilt is reserved for the highlight block and the hero side cards at xl. Focus outlines (2px ink, 3px offset) follow each element's own radius.

## Components

### Buttons
Confident, round and dark.
- **Shape:** full pill.
- **Primary:** Forest Ink fill, lime semibold label with a trailing arrow; 52px tall, 24px padding (40px / 16px for the nav size). Hover lifts the shadow and nudges the arrow 2px right; press scales to 0.97. All transitions 300ms on ease-out-expo.
- **Done state:** on click it turns lime with an ink label and a check ("You're early. We'll tell you at launch."). It is visual only.
- **Secondary:** 85% white pill on sky with an ink label and play icon, 100% white on hover. Lives only on the sky panel.
- **Focus:** 2px ink outline, 3px offset, global.

### Chips
- **Status pills** (28 x 62px, 11px): PAID is lime fill, bold, 0.06em tracking, and lands once on load (scale 1.6 to 0.94 to 1 with a blur, 620ms after a 700ms delay). Owes is rust text with a rust ring; Share and Part are muted text with a hairline ring.
- **Segmented control:** Paper Tint pill track, 4px padding; the active segment is an ink pill with lime text.
- **Feature status chip** (Groups): 8% white fill, 10% white ring, small semibold, placed under the feature title.

### Cards / Containers
- **Product card:** white, 20 to 24px radius, soft daylight shadow, 5% ink ring, 16 to 24px padding. Inner rows are Paper Tint at 16px radius. Used only in the hero stage and How it works.
- **Sky panel:** inset, 22px radius (30px sm+), sky gradient with the rendered cloud bank anchored to the bottom.
- **Ink band:** inset, same radii, Forest Ink with paper type; body copy in a pale green-grey; hairline dividers at 15% white.
- **Step panel:** Haze to near-white gradient, 28px radius, holding one step's product card.
- **Facts strip:** 24px radius, three paper cells divided by 1px hairlines.

### Navigation
- **Desktop:** links in a translucent pill (25% white, 40% white ring) inside the sky panel; 14px medium ink labels, each link a pill that fills 70% white on hover.
- **Mobile:** a 40px round 80% white button whose two bars rotate into an X; it opens a white dropdown card (22px radius, menu shadow) with large display-weight links on Paper Tint hover. Escape closes it and returns focus.
- **Footer:** wordmark, one line of purpose, two link columns with small semibold column headings, underline-on-hover links in Ink Soft.

### Tone reminder (signature)
A white chat card showing the reminder Poola sends. A four-way tone switcher (Friendly, Neutral, Firm, Pidgin) swaps the message, which cross-fades in (360ms, blur 6px to 0, rise 4px). The link renders in Geist Mono, underlined at 30% ink.

### Step header
How it works steps lead with a 40px (44px sm+) Forest Ink disc carrying an extrabold paper numeral, inline with the h3.

### FAQ accordion
Native details/summary, one open at a time, hairline-ruled. The toggle is a 32px disc: Paper Tint plus at rest, ink with a lime minus when open.

## Do's and Don'ts

### Do:
- **Do** keep every word Forest Ink or its tints (Ink Soft, Ink Mute).
- **Do** use lime only as a fill meaning settled or go, or as text on Forest Ink.
- **Do** give a section headline at most one tilted lime highlight block (-1.5deg) behind its closing phrase.
- **Do** set section headings at clamp(2.4rem, 5.4vw, 4.5rem), extrabold, -0.04em, 0.98 line height.
- **Do** set every amount with tabular figures and the ₦ sign.
- **Do** build panels as inset rounded fields (22px / 30px sm+) with the 8px / 12px page inset.
- **Do** lift product cards with the soft daylight shadows and a 5% ink ring.
- **Do** honour prefers-reduced-motion: the PAID landing and the tone cross-fade switch off.
- **Do** write in plain English; Pidgin appears only as the Pidgin reminder sample.
- **Do** label demo data as an example.

### Don't:
- **Don't** use people photography, stock imagery or illustrations.
- **Don't** put demo product cards anywhere but the hero and How it works; every other section is text only.
- **Don't** show receipts, receipt reference IDs or PAID stamps on receipts. A lime PAID status pill on a split is fine.
- **Don't** put eyebrow labels, kickers or overlines above headings.
- **Don't** set lime text on white or sky.
- **Don't** use Geist Mono for amounts, labels or headings.
- **Don't** use hard offset shadows, grey shadows or glows.
