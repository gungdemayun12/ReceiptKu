# DESIGN.md — Nota (Receipt Generator)

Direction file for the receipt generator app. Read this before any UI change, then apply the antislop rules as a filter.

## Product

A print shop for receipts. Small business owners (warung, minimarket, restoran, laundry, bengkel, toko daring) fill in one screen, see the receipt live, then print it on a 58 mm or 80 mm thermal printer or share it.

## Audience reality check

Most users are 35 to 60, often using a phone in a shop with bright light and one hand. They know how to type a price and press print. They do not know what "PPN" means unless we explain it. They will not read a tooltip. Clarity outranks cleverness in every choice below.

## Identity: "buku nota toko"

The visual language is the Indonesian shop ledger: a paper receipt book with carbon copy, a rubber stamp, and red ink. Not a SaaS dashboard. Not a fintech app. A tool that looks like it belongs on a counter next to a cash box.

- **Paper, not glass.** Surfaces are warm off-white (`#fbf8f1`) with a hairline rule, like a receipt pad. No glassmorphism, no floating cards with soft glow.
- **One red, used like a stamp.** Brick red (`#a8322a`) is the single accent. It marks the active step, the primary action, and a real error. It does not decorate icons, borders, and backgrounds at the same time.
- **Ink, not shadow.** Hierarchy comes from rules, weight, and space, not from drop shadows. One shadow only: the receipt paper itself lifts off the desk, because it is the object you are producing.
- **Numbers behave like money.** Every rupiah amount uses tabular figures so columns line up in the receipt preview. This is the product's core legibility need.

## Palette (R-29: 2 core + 1 accent)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | `#fbf8f1` | `#16130f` | App background, the "desk" |
| `--surface` | `#ffffff` | `#221d18` | Form cards, panels |
| `--surface-sunk` | `#f4efe4` | `#1c1814` | Inset fields, inactive tabs |
| `--ink` | `#221c17` | `#f3ece1` | Primary text |
| `--ink-2` | `#5c5348` | `#b3a795` | Secondary text (AA on both surfaces) |
| `--ink-3` | `#8a7f70` | `#8a7f70` | Only for non-essential meta, never body copy |
| `--rule` | `#e2d9c8` | `#332b23` | Hairlines, dividers |
| `--stamp` | `#a8322a` | `#e0736a` | Accent: active step, primary button, error |
| `--stamp-ink` | `#ffffff` | `#16130f` | Text on the accent |
| `--ok` | `#2f6b3f` | `#6fbf85` | Success state only |

Reason for red: the PRD sets `#c62828` as the brand. I keep the family but move it to brick (`#a8322a`) because pure `#c62828` on cream vibrates and fails AA at small sizes; brick reads as ink, not as a warning, and still reads as "the shop's stamp".

## Typography

- **UI face: "Plus Jakarta Sans".** Chosen because it was drawn for Indonesian readers and has a tall x-height, so it stays readable on a phone at 15px. Not Inter (the model default), not a generic geometric sans.
- **Receipt face: the mono stack the user picks** (`Courier Prime`, `Space Mono`, `VT323`, `Share Tech Mono`, `Inconsolata`). That is the paper's voice, not the app's.
- **Scale:** 15px base on mobile, 15px desktop (a shop tool, not a marketing page). Labels 13px semibold, never uppercase with wide tracking except the small field captions which are genuinely labels.
- **Money:** `font-variant-numeric: tabular-nums` on every amount, input, and total.

## Layout logic

The job on this screen is: **fill in, check the receipt, print.** So the layout is a workbench, not a dashboard.

- **Desktop (>= 1080px):** two panes. Left: the form, grouped into numbered sections (1 Toko, 2 Transaksi, 3 Barang, 4 Pembayaran, 5 Penutup). Right: a sticky receipt preview with the print actions pinned under it. The preview is always visible, because checking while typing is the whole point.
- **Tablet (720 to 1079px):** one column form, preview sits in a sticky bottom sheet you can expand, so you never lose your place.
- **Phone (< 720px):** one column. A compact top bar with the store name and a live total. A bottom action bar with the two things a thumb needs: "Lihat Struk" and the current step's next action. Bottom bar reserves its own height so nothing hides behind it.

## Motion (dial MOTION 1)

Hover, focus, and active states only. One transition: the receipt preview cross-fades when a field changes it (so the eye catches that the paper updated). Nothing loops, nothing floats, nothing parallaxes. `prefers-reduced-motion` turns the fade off.

## Dials

`ENERGY 1 / RHYTHM 2 / MOTION 1`

- ENERGY 1: calm, legible, a tool for a shop counter. No hero, no spectacle.
- RHYTHM 2: sections share a rhythm but the receipt pane and the summary strip break it on purpose.
- MOTION 1: hover and focus only.

## Non-negotiables

- Every input has a visible label and a hint only where a person could actually get it wrong (tax, discount, rounding).
- Errors appear under the field, in words a shop owner reads: "Nomor HP harus diawali 08", not "Invalid format".
- The receipt preview always looks like paper, in both themes. It is the product.
- Tap targets 44px minimum, 48px for the primary action.
- The number "Rp" is always written, never a bare number, in the UI. Inside the receipt, the column is already money and follows the paper convention.
