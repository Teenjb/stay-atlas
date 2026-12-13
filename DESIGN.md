---
name: Stay Atlas
description: A bright, editorial hotel comparison with illustrative Japanese stay photography and one clear lowest total per property.
colors:
  paper: "#f7f8f5"
  surface: "#ffffff"
  ink: "#26342d"
  muted: "#66736a"
  line: "#e4e9e3"
  forest: "#466b52"
  forest-deep: "#31543f"
  forest-soft: "#edf3ed"
  brass: "#a77936"
  success: "#43865c"
  unavailable: "#bd6254"
  error-surface: "#fff8f6"
typography:
  display:
    fontFamily: "Georgia, Times New Roman, serif"
    fontSize: "clamp(39px, 5vw, 64px)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "9px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.1em"
rounded:
  sm: "6px"
  md: "9px"
  lg: "13px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "14px"
  lg: "23px"
  xl: "34px"
components:
  button-primary:
    backgroundColor: "{colors.forest}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "14px 18px"
    typography: "{typography.body}"
  search-panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "9px"
---

# Design System: Stay Atlas

## Overview

**Creative North Star: The Bright Field Guide**

Stay Atlas now reads like a concise travel journal: warm white paper, restrained forest-green controls, editorial serif headings, and real illustrative room photography. Search results put the property image and identity first, then show one price: the cheapest supplier's complete stay total. The supplier behind that total stays visible. Photos are illustrative and are not matched to the synthetic hotel names.

### Key characteristics

- White and soft-paper surfaces provide the page's base; green marks primary actions and confirmed states.
- Manrope carries controls and metadata; Georgia adds a calm editorial voice to the page and hotel names.
- Hotel rows use left-aligned photography, a readable property summary, and one right-aligned total.

## Color rules

- Use paper `#f7f8f5` for the page canvas and white `#ffffff` for the search instrument.
- Use ink `#26342d` for primary text and muted `#66736a` for secondary copy.
- Reserve forest `#466b52` for the search action and key navigation accents; use brass `#a77936` sparingly for ratings.
- Pair provider status colors with explicit text: green for available, muted red for unavailable, gray-green while checking.
- Use warm white `#fff8f6` and muted red for failure notices.

## Typography and layout

- Keep Georgia for the hero and hotel names; use Manrope for the task UI and tabular price figures.
- Center a 1240px page shell. The desktop form uses one row; tablet moves the action below the fields; phone uses a two-column field layout.
- Results use a 184px photo, flexible hotel details, and a compact lowest-total column on desktop. At phone widths, the photo sits left of the details and price.
- Use thin green-gray rules between results, modest 9px photo corners, and a restrained shadow under the search panel.

## Components

### Hotel result
- Use one illustrative image per row and mark it as illustrative.
- Show property name, location, rating, review count, guest capacity, and two amenities.
- Show only the cheapest provider's total stay price, with that provider's label and a “Lowest total” cue. Do not show other supplier prices or a nightly price.

### Search action and fields
- Forest-green fill with white text; preserve hover, disabled, loading, and visible focus states.
- White search surface with compact labels, dark field values, and thin dividers.

### Provider status and synthetic data
- Keep provider availability, the synthetic-data notice, and the non-bookable footer explicit.
- Label photos illustrative so they cannot be mistaken for verified photos of the synthetic listings.

### Motion and accessibility
- Preserve reduced-motion behavior and keyboard focus visibility.
- Images are decorative context; the visible illustrative label explains their relationship to the mock listing.
- Keep the price readable with tabular numerals and sufficient contrast.
