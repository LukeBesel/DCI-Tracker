# Cadence mobile

The test build contains the free, standalone map and personal stops only.
It does not include any historical files, third-party logos, payments or remote score service.
Use Node 22 or later. Run `npm ci` and `npm run sync` from mobile/.
Open the generated Android Studio or Xcode project with `npx cap open android` or
`npx cap open ios` on the appropriate development machine. Verify the provisional
identifier com.lukebesel.cadence before registering a store app.
Debug signing is for testing only. Do not distribute a debug build through the stores.
