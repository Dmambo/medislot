# 06 – Design system

## Approach
- **Mobile first:** every screen is designed at phone width (390 px) first, then widened for desktop.
- **Style "Lumière":** bright, modern, friendly. Warm off-white background, bold display type,
  strong blocks of colour, big rounded shapes, generous spacing. No generic template look
  (no tinted icon squares everywhere, no left-border cards, no gradient washes).
- Mockups: design canvas "MediSlot – Maquettes des écrans", page **Mobile**.

## Colours
| Token | Hex | Use |
|-------|-----|-----|
| ink | `#0E1222` | Text, dark cards, primary "Continuer" buttons, tab-bar text |
| ink-soft | `#4A5068` | Secondary text |
| bg | `#F5F4EF` | Page background |
| surface | `#FFFFFF` | Cards |
| line | `#E2E0D8` | Dividers |
| blue | `#2B4EFF` | Main accent: selection, links, progress, highlights |
| blue-soft | `#E6EBFF` | Soft blue backgrounds, active tab |
| amber | `#FFB020` | Second accent: avatars, key actions, highlights |
| amber-soft | `#FFF1D6` | Absences / warnings background (text `#4D3300` / `#7A4A00`) |
| success | `#DDF7E8` / `#14683E` | TERMINE |
| danger | `#FFE1DA` / `#A12A12` (dot `#FF5A36`) | ANNULE |
| neutral | `#ECEBE6` / `#4A5068` | ABSENT_PATIENT |

## Typography
- Display / numbers: **Bricolage Grotesque** (700–800, tight letter-spacing).
- Body / UI: **Manrope** (500–800).
- Big times (e.g. "10:30") in display font, 60 px+ on hero cards.

## Shapes
- Radius: 12 / 18 / 26 px (cards up to 30 px); pills fully rounded.
- Shadows: hairline ring for cards, deep soft shadow only on hero/selected elements.
- Touch targets ≥ 44 px.

## Patterns
- Booking steps: back button + "Étape X sur 5" + 5-segment progress bar + big title + fixed bottom CTA.
- Selected option: solid blue card (white text) with amber accent.
- Role navigation on mobile: bottom tab bar (patient / médecin / admin sets).

Tokens live in `frontend/src/styles/_tokens.scss`.

## History
- 2026-12-09 – First direction (teal, Inter, cards) rejected as too generic.
- 2026-12-09 – New direction "Lumière" + mobile-first adopted.
