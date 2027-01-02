# Release readiness

Last checked: 2 January 2027, against Apple's App Review Guidelines (updated 16 October 2026) and Google Play's current help pages.

| Store | Status | Why |
| --- | --- | --- |
| Apple App Store | **Blocked** | No app ID, publisher, support email, public privacy page, working account emails or final icon |
| Google Play | **Blocked** | The same, plus the public account deletion page and the closed test |

The app itself passes its automated checks. It hasn't been tried as an installed store build on a real phone.

Run `npm run release-check` in `greg-mobile-frontend` at any time. It lists what is still missing from the code.

P0 blocks a release. P1 should be done before launch. P2 is useful. P3 can wait.

## Still open

### P0

- [ ] **App ID.** Permanent after the first release. Set `ios.bundleIdentifier` and `android.package` in `app.json`.
- [ ] **Publisher and support email.** Fill in `src/config/publisher.json`. Until then, the app shows no contact and the policy says "the GREG team".
- [ ] **Public web pages.** Run `npm run pages`, put the pages online and add their address to `publisher.json`. Apple needs the privacy and support links. Google also needs the account deletion link.
- [ ] **Account emails.** Supabase's built-in email only reaches members of our own Supabase team, at 2 an hour. Connect an email service under Authentication > Emails > SMTP. Until then, nobody else can add an email or reset a password.
- [ ] **Logo, icon and splash.** Replace `icon.png`, `adaptive-icon.png` and `splash-icon.png` in `assets`. Android also needs a white, see-through notification icon.
- [ ] **Map and route services.** Both are free community servers for light use, and can block a busy app without notice. Choose a paid or self-hosted service, then set `EXPO_PUBLIC_TILE_URL` and `EXPO_PUBLIC_ROUTE_URL`. Update the privacy policy, and the credits in About, to match.

### P1

- [ ] **112.** Ghana announced 112 as one number for police, fire and ambulance. GREG shows only 191, 192 and 193. Confirm with the services which numbers work, then decide whether to add it.
- [ ] **Legal review.** The privacy policy and terms describe what the app does today, but a lawyer hasn't read them. Check the under-13 wording, the 30-day promise for deletion by email, and that the laws of Ghana apply.
- [ ] **Data Protection Commission.** Ghana's Act 843 says anyone handling personal data must register: https://dataprotection.org.gh/registration/
- [ ] **Mechanic's review** of the service intervals. Two parts still have none.
- [ ] **Someone qualified to read the emergency guides.**
- [ ] **Supabase settings:** raise the anonymous sign-in limit (people on one mobile network can share an address), add CAPTCHA, set the minimum password length to 8, and move off the free plan, which pauses quiet projects and has no automatic backups.
- [ ] **Real phones.** Use a store-style build on an iPhone and at least two Android phones. Check permissions, a reminder arriving with the app closed, a real drive, calls, and login on a second phone.

### P2

- [ ] Let drivers suggest a garage. Only about 280 are listed in Ghana, and more than half have no name.

### P3

- Crash reporting. Both stores already give basic crash reports for free.
- Analytics, other languages, sharing, and GREG Pro. Anything sold inside the app must use Apple's and Google's own payments.

## Done in this review

- Privacy policy, terms, Help and About, inside the app and readable with no signal
- Links to the terms and policy before anyone starts
- Credits for the map, places, roads and car list, which their licences ask for
- Notes that guidance is general, and that GREG isn't an emergency service or run by the government
- Removed the unfinished GREG Pro page
- A recovery page if a screen breaks, and a proper page for dead links
- Three Android permissions removed: drawing over other apps, and reading and writing storage
- iPhone privacy details, encryption answer, a clearer location message and store build settings
- iPhone only for now. iPad support can be added later, but can't be taken away once released
- Dead connections give up after 25 seconds. Android could wait for ever
- Quick double taps open a page once
- Tasks can be edited. Tasks and trips ask before deleting
- Show password button, and a one-minute wait between codes
- Tapping a reminder opens the page it is about
- The welcome heading fits on very small phones

## Apple App Store checklist

**In the app**

- [x] Account deletion inside the app, also for people with no email (5.1.1(v))
- [x] Works without a login or personal details (5.1.1(v))
- [x] Privacy policy inside the app (5.1.1(i))
- [x] Permission messages say why, and a town can be chosen instead of sharing location (5.1.1(ii), (iv))
- [x] Sign in with Apple isn't needed, because GREG has no Google or Facebook login (4.8)
- [x] Nothing is sold, and no page mentions buying (3.1.1)
- [x] No content from other users, no ads and no tracking
- [ ] Final icon and launch screen (2.1)
- [ ] Permission to use every outside service (5.2.2): see the map services above

**In App Store Connect**

- [ ] Apple Developer Program membership, in the publisher's name
- [ ] App name (up to 30 characters; check that "GREG" is free), subtitle, description, keywords, category
- [ ] Support link and privacy policy link
- [ ] iPhone screenshots of the app in use
- [ ] App privacy answers (table below)
- [ ] Age rating questions
- [ ] Encryption: the build says GREG uses only standard, exempt encryption. Confirm you agree
- [ ] Review notes (below)
- [ ] From April 2027, builds need Apple's iOS 27 tools. Check the Xcode version EAS uses

## Google Play checklist

**In the app**

- [x] Targets Android 16 (API 36), which new apps need
- [x] Asks only for location (while in use), notifications, vibration, restart (to keep reminders) and internet
- [x] Explains location and notifications before asking
- [x] Account deletion and privacy policy inside the app
- [x] Production builds are app bundles
- [ ] Final icon

**In Play Console**

- [ ] Developer account. A personal account made after 13 November 2023 needs a closed test with at least 12 people for 14 days in a row first
- [ ] Privacy policy link and account deletion link
- [ ] Data safety form (table below)
- [ ] App access: "All features work without special access"
- [ ] Content rating, target audience (not children) and ads (none)
- [ ] Government apps declaration: not a government app. Say so in the description, and link official sources for the emergency numbers
- [ ] Health apps declaration: no health features
- [ ] Store listing: 512 px icon, 1024 x 500 banner, phone screenshots, short and full description
- [ ] Play App Signing

## Privacy answers for both stores

Check these against the forms before sending. They describe the app as it is today.

| Information | Collected | Linked to the person | Why |
| --- | --- | --- | --- |
| Name, email | Only if they add them | Yes | Account |
| User ID (random) | Yes | Yes | Saving the garage |
| Car records, notes, tasks, trips | Yes | Yes | The app's main job |
| Exact location | Sent for directions, not kept by us | No | Directions |
| Approximate location | Sent for nearby places, not kept by us | No | Nearby places |
| VIN | Sent to NHTSA if they look one up, not kept by us | No | Filling in the car |

- Used for tracking or ads: **no**
- Sold: **no**
- Encrypted while being sent: **yes**
- People can ask for deletion: **yes**

## Notes for the reviewers

> GREG is a car-care app for drivers in Ghana. No login is needed: tap Get started, then Add a vehicle. Most features are ready after that.
>
> To see nearby places from outside Ghana, refuse location and choose a town such as Accra. Directions need a real or simulated location in Ghana.
>
> To delete an account: Profile > Delete my account.
>
> Location is used only while the app is open, for nearby places and driving directions. It isn't used to send help. The emergency buttons open the phone's own dialler.

## Store builds

```
npx eas-cli@latest build -p android --profile production
npx eas-cli@latest build -p ios --profile production
```

Add the values from `.env` to EAS as environment variables first. `.env` isn't on GitHub, so a cloud build doesn't have it.

## Features considered

| Feature | Needed? |
| --- | --- |
| Push notifications from a server | No. Reminders come from the phone and work offline |
| Search and filters | Already there for cars, emergencies and the map |
| Reporting and blocking | No. Users can't see each other's content |
| Payments and subscriptions | No. Nothing is sold |
| Bookmarks, sharing, other languages | Later |
| Analytics and crash reporting | Later, with the privacy policy and store answers updated first |

## Checks run on 2 January 2027

| Check | Result |
| --- | --- |
| Type check and lint | Clean |
| App tests, as iPhone and Android | 388 passed, 0 failed |
| Database tests, including one user trying to reach another's data | 21 passed, 0 failed |
| iPhone and Android code bundles | Built |
| iPhone and Android project files generated, permissions read | As listed above |
| New pages viewed in light and dark, large and very small phones | No overflow |
| Signed store build, real phones, screen readers on a real phone | **Not done** |
