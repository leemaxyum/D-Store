# D-Store

A local, fictional campus quick-commerce demo. Students browse before selecting a classroom, place a guest order, and track it by a private link. Staff sign in to fulfill orders and manage inventory. No payment or messaging service is called.

## Run locally

Requires Node.js 22 or newer and npm.

```bash
npm install
cp .env.example .env.local
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Staff desk: [http://localhost:3000/staff](http://localhost:3000/staff). The development-only staff password is `demo-staff-123` when `STAFF_PASSWORD` is unset. Set a unique `STAFF_PASSWORD` in `.env.local` before running a production build; production refuses the demo password or missing credentials. Staff sessions expire after eight hours and sign-out revokes the server-side session.

SQLite is stored at `data/dstore.sqlite` and persists across restarts. `npm run seed` creates the database and inserts the catalog only if it is empty; it does not overwrite orders or staff inventory changes. To start from a fresh demo, stop the app, remove `data/dstore.sqlite` and its WAL files, then run `npm run seed`.

## Change the demo

| Setting | File |
| --- | --- |
| College name, academic blocks, floors, rooms, inactive rooms, hours, delivery fee and threshold, break windows | [`campus.json`](./campus.json) |
| Product IDs, names, categories, pack sizes, prices in paise, starting stock and image paths | [`products.json`](./products.json) |
| Locally stored source photos | [`public/images/products`](./public/images/products) |
| Photo source, creator, and license details | [`image-sources.json`](./image-sources.json) |
| Staff password and optional database path | `.env.local` from [`.env.example`](./.env.example) |

Room IDs are explicit and stable, e.g. `eng-2-room-204`. Keep IDs stable when changing a label. Orders snapshot the destination label and handoff note. Existing product rows are retained after seeding, so catalog changes require a new demo database or a migration.

The catalog uses real source photos from Wikimedia Commons, Openverse-indexed sources, and Pexels. See [Image credits](http://localhost:3000/image-credits) for each photo's source, creator, and license. Photos were resized and converted to JPEG for this demo. Some show a representative item rather than the exact listed pack or brand.
The package's ISC license applies to the app code; the catalog photos retain the individual licenses listed in [`image-sources.json`](./image-sources.json).

Ordering uses **Asia/Kolkata** and is closed outside configured hours. An available break can be selected until five minutes before it starts. The tracking link contains a random token and exposes no student name or mobile number. Staff cookies are HTTP-only. This is a local demo, not a production deployment.

## Pilot deployment checks

Before using real student data, supply a unique `STAFF_PASSWORD`, serve the app over HTTPS, keep `DATABASE_PATH` and SQLite WAL/backup files outside any public web root with access limited to the app process, and set a trusted proxy or gateway rate limit for `/api/staff/login` and `/api/orders`. The app also limits staff login failures globally to 10 per 15 minutes; a busy or hostile pilot needs a per-client limit at the gateway to avoid staff lockout. The proxy must preserve the external request origin so same-origin checks work. Arrange data retention, backup, access logging, and staff account management for the pilot environment. These deployment controls are not part of the local demo.

Tracking URLs are bearer links. The app prevents referrer transmission and browser caching on tracking and staff routes, and keeps the last tracking link only in the current browser tab. Anyone who receives a tracking link can still view that order's status and classroom destination. Share links only with the student who placed the order.

## Checks

```bash
npm run build
npm run lint
npm run typecheck
npm run smoke # while npm run dev is running during campus operating hours
```
