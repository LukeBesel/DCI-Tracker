# Cadence mobile

The test build bundles a validated results snapshot and free map. It requests current JSON from GitHub Pages and falls back to bundled files offline. Official marks require connectivity. Billing is excluded.
Use Node 22 or later and Python 3.12 with scraper/requirements.txt installed. Run `npm ci` and `npm run sync` from mobile/.
Open the generated Android Studio or Xcode project with `npx cap open android` or
`npx cap open ios` on the appropriate development machine. Verify the provisional
identifier com.lukebesel.cadence before registering a store app.
Debug signing is for testing only. Do not distribute a debug build through the stores.
