# Behind the Facade

A QR-code trail through four physics buildings in Im Neuenheimer Feld (IMSEAM, EINC, PI, KIP).
Visitors scan a code next to an exhibit, read about it on their phone, and collect a stamp in a digital passport.

The full guide, with a live stamp gallery and every field explained, is built into the site:
open `organiser.html` on your computer and go to **How this site works**. This page is not published, so visitors never see it.

## Try it

Double-click `index.html` for the visitor site. Double-click `organiser.html` for the guide and the QR codes
(stamps are saved in that browser).

## What to edit

| File | What it is |
|---|---|
| `stations.js` | **All content.** Settings, buildings, stations, stamps, map positions. |
| `images/` | Photos (about 1400 px on the long side, under ~300 KB each). |
| `widgets.js` | Interactive add-ons, e.g. the pendulum time bar. |
| `style.css` | Colours and fonts (colours at the top). |
| `app.js`, `index.html` | Logic and page skeleton for visitors. No need to touch. |
| `organiser.html`, `organiser.js` | Guide and QR codes. Not published: they stay on your computer. |
| `vendor/` | QR code library. No need to touch. |

## Add a station

1. Put its photos into `images/`.
2. In `stations.js`, copy a whole station block (`{` … `},`) and change the fields.
3. Give it a new `id` (lowercase, digits, hyphens). The id is part of the QR link, so never change it after printing.
4. Reload. The station appears in the passport, on the map and on the QR page.

## Stamps

The passport shows the number of stamps collected, not the total, so stations can be added without changing any text.
Stamps appear on the passport in the order they were collected.

Set in each station's `stamp`: `shape` (`circle`, `hexagon`, `square`, `ticket`), `ink` (colour),
`icon` (`pendulum`, `field`, `detector`, `prism`, `neuron`, `printer`, `star`) and `label`.
Or use your own picture with `image: "images/stamps/name.png"`.

## Put it online (GitHub Pages)

1. New public repository on github.com → **Add file → Upload files** → drag in the visitor files only (not `organiser.html` or `organiser.js`).
2. **Settings → Pages** → Branch `main`, folder `/ (root)` → Save.
3. The site is live at `https://USERNAME.github.io/REPOSITORY/` after about a minute.
4. Put that address into `url` at the top of `stations.js`.

## QR codes

Open `organiser.html` on your computer and go to **QR codes** (`#qr`). It makes one printable A6 sign per station
(code = website address + `#` + station id). Test every code with a phone, then download and print.
The QR code page is not published, so visitors never see it.
Texts, photos and stamps can change later without reprinting; only a new address or id needs new codes.

## Good to know

- Stamps are stored in the visitor's browser only: no accounts, no data collected, but also lost when browser data is cleared.
- Anyone who types a station address gets its stamp. A quiz about something only visible on site makes that harder.

QR code library: Kazuhiko Arase, MIT license (`vendor/qrcode.js`).
