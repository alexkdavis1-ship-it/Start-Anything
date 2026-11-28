# First Million Views business cards

Seven card designs built around the offer (1M views in 90 days or your money back), with print-ready files.

- `fmv-cards.html` is the preview page: every design, the order recommendation, prices and sources.
- `print/` holds the files to upload. All text is converted to outlines, so no fonts are needed.
- `preview/` holds PNG renders of each design. `_print-proof.png` shows the print files with their flat layer colors.

## Which file goes where

| Design | Upload | Vendor |
| --- | --- | --- |
| Play Through (black metal) | `playthrough-front.pdf`, `playthrough-back.pdf` | My Metal Business Card, Executive Pack |
| The Plaque (gold metal) | `plaque-front.pdf`, `plaque-back.pdf` | 4over4 metal cards, gold |
| Day 1 to Day 90 (lenticular) | `lenticular-frame1-day1.pdf`, `lenticular-frame2-day90.pdf`, `lenticular-back.pdf` | 4over4 3D lenticular, 2-frame flip |
| The Reel (frosted plastic) | `reel-front.pdf` | 4over4 clear cards, frosted |
| The Receipt (paper) | `receipt-front.pdf` | Any printer, uncoated, vertical |
| The Flipbook | `flipbook-24-pages.pdf` | Flippies (quote) |
| The Screen (video card) | none yet: the vendor supplies the cover template | PrintAVizion |

## Metal file layers

Metal files are 85.6 x 54 mm with no bleed. Layer colors:

- `ENGRAVE` / `ETCH_BLACK_FILL`: black = laser etch (on the gold card, etch then fill black)
- `COLOR_FILL_RED`: #E2401F color fill
- `CUT_THROUGH`: magenta hairline = cut all the way through
- `CARD_OUTLINE`: cyan hairline = card edge, not printed

Paper and plastic files are 3.5 x 2 in with 0.125 in bleed on every side.

## Rebuild with your details

1. Edit `details.json` (name, title, phone, email, web). The QR codes point to `https://` + `web`.
2. `npm install`
3. `node build.js`

`cards.js` draws every design. The preview page and the print files both come from it.
