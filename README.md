# Movies Booking App

A front-end movie ticket booking prototype made with HTML, CSS, and JavaScript.

## Choose a version

The repository contains two versions. The working, feature-rich page is [`main/index.html`](https://elorapeter.github.io/movies-booking-app/main/index.html); the root page is an earlier seat-map trial.

- `main/index.html` — the richer Cinematic Theater experience with movie/showtime selection, standard and premium seats, a booking confirmation flow, and receipt download support.
- `index.html` — the earlier, simpler seat-map prototype.

Use `main/index.html` for the current app. It offers movie and showtime selection, a 30-day date list, keyboard-accessible standard and premium seats, a live fare summary, local booking history, editable future bookings, feedback, and downloadable sample receipts.

## Cinema management preview

Open [`main/admin.html`](main/admin.html) to preview a multi-cinema workspace. In this browser-only prototype, the super-admin preview can create venue workspaces and each workspace can customize its name, currency and accent, add/remove movies, set screening-room capacities and seat prices, and draft dated screenings. Movies and room layouts feed into the matching booking preview through the `cinema` query parameter, and each cinema's sample bookings are stored separately on this device.

The admin preview has no login or server authorization; role labels are visual only and all state is editable in browser storage. It is suitable for product demonstrations, not real operations. A sellable hosted version needs server-side authentication and tenant roles, shared database storage, booking concurrency controls, and a payment provider integration.

## Run locally

No build step is required. Open the chosen HTML file in a modern browser, or serve the repository with a static file server. The feature-rich version loads Tailwind CSS, Poppins, and jsPDF from CDNs, so those external resources require an internet connection.

## Project files

- `main/index.html`, `main/styles.css`, `main/script.js` — feature-rich booking prototype
- `index.html`, `style.css`, `app.js` — earlier seat-map prototype
- `image/` — image assets

## Current limitations

Bookings and feedback stay in browser storage on the current device. There is no booking API, shared seat inventory, payment gateway, or server-side confirmation. The prototype does not request card information. Downloaded receipts are sample summaries, not paid tickets or confirmed theater reservations.

## Run checks

Run `npm test` with Node.js to verify movie pricing and standard/premium ticket totals.
