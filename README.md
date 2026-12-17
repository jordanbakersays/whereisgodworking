# Where's God at Work?

A mobile-first shared map. People pick a spot (address search, their location, or tapping the map),
choose what happened, and an emoji pin drops on the map. No logins, no names, no notes.

## Privacy
- Addresses are never sent to or stored by our server. Address search runs in the visitor's
  browser against OpenStreetMap's Nominatim, and only the resulting point is used.
- The database stores only: latitude/longitude (rounded to 4 decimals, about 11 m), category, and timestamp.

## Categories
| Key | Emoji | Label |
|---|---|---|
| coffee | ☕ | Coffee or meal with a friend |
| neighbor | 🏡 | Connecting with a neighbor |
| invite | ⛪ | Invited someone to church |
| gospel | ✝️ | Gospel or faith conversation |
| prayer | 🙏 | Praying for someone |
| other | ✨ | Other opportunity |

To change them, edit `CATEGORIES` in `public/categories.js` and `CATEGORY_KEYS` in `functions/_categories.js`.

## Stack
- `public/` static site (Leaflet map, CARTO light basemap, marker clustering; vendored, no CDN)
- `functions/api/pins.js` Cloudflare Pages Function: `GET /api/pins`, `POST /api/pins`
- `functions/api/admin/` password-checked admin API: `POST /api/admin/login`, `DELETE /api/admin/pins/:id`
- Cloudflare D1 database bound as `DB` (`schema.sql`)

## Admin page
Go to `/admin`, enter the admin password, and remove any pin from the map or the list.
The password is the `ADMIN_PASSWORD` secret (Cloudflare Pages > Settings > Variables and Secrets).
Locally, put `ADMIN_PASSWORD=something` in `.dev.vars` (not committed). Sign-in lasts until the browser tab closes.

## Run locally
```
npm install
cp wrangler.toml.example wrangler.toml
npm run db:init:local
npm run dev        # http://localhost:8788
```

## Settings
- Starting map view when there are no pins: `CONFIG.home` at the top of `public/app.js`.
- Accent color: `--accent` in `public/style.css`.

## Deploy (Cloudflare Pages + D1)
See SETUP.md for the click-by-click dashboard setup (no command line needed).

Command-line alternative: rename `wrangler.toml.example` to `wrangler.toml`, run
`npx wrangler d1 create wheres-god-at-work`, paste the `database_id` into it, then
`npm run db:init:remote` and `npm run deploy`. Note that once `wrangler.toml` is in the
repo, Cloudflare uses it for bindings instead of the dashboard settings.
