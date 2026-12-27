# Travel Atlas iPhone and iPad app

The whole map is packed into the app and works without internet. The build step `copy-web.sh` copies the website version that
`explore/index.html` points to, so the app always gets the same version as cestmalte.eu/explore. `web/bridge.js` connects the web code to
the iPhone: share sheet, location, copying, vibration, saving files, status bar. The app adds a "Country of the day" widget, countries in
the iPhone search and a menu on a long press of the icon.

Once a day the app fetches four data files from cestmalte.eu (exchange rates, travel warnings, visa rules). Data only, never code:
Apple's guideline 2.5.2 doesn't allow downloading code. **So a new website version reaches the app only with an app update.**

## Try it on your own iPhone (free)
1. Xcode → Settings → Apple Accounts: add your Apple Account.
2. Open `TravelAtlas.xcodeproj`. In the target **TravelAtlas** → Signing & Capabilities pick your team. Do the same in the second
   target, **CountryWidget**.
3. Connect the iPhone, pick it at the top of the window, press ▶.

With a free account the app stops opening after 7 days; press ▶ again. Test builds have their own identifier (`…travelatlas.test`), so they
never get in the way of the App Store app and keep their own data.

## Release
1. Raise `CURRENT_PROJECT_VERSION` (every upload) and `MARKETING_VERSION` (every release) for the project, not per target.
2. Pick "Any iOS Device" at the top → Product → Archive → Distribute App → App Store Connect.

## Checks
The GitHub workflow **iPhone app** builds the app, starts it on simulated devices (`try-out.sh`) and keeps the pictures.
