# GREG

GREG is a car-care app for everyday drivers in Ghana. It shows what your car needs and when, helps you plan fuel, and gives you emergency steps that work without a signal.

This is the mobile frontend, for Android and iPhone.

## What it does

- **Garage:** your cars, their odometer readings, and the parts that need attention
- **Vitals:** 20 parts, with service history, what is overdue or due soon, picture checks and warning signs
- **Fuel:** a fill-up log, trip estimates based on your own driving, and trip dates with a reminder
- **Map:** mechanics and fuel stations nearby
- **Emergency:** Ghana's emergency numbers, 19 guides and two checklists
- **Reminders:** phone notifications for services and tasks

## Built with

Expo SDK 58, React Native 0.88, Expo Router and TypeScript. Supabase handles accounts and online saving, and is optional while developing.

## Get started

You need Node.js 22.13 or newer (24.3 or newer on version 24), and the **Expo Go** app on your phone.

```
npm install
npm start
```

Connect your phone and computer to the same Wi-Fi or hotspot, then scan the QR code with Expo Go on Android or the Camera app on iPhone.

**If something goes wrong**

- **Windows says "running scripts is disabled":** use `npm.cmd` and `npx.cmd` in place of `npm` and `npx`, or switch to Command Prompt.
- **The phone can't connect:** run `npx expo start --tunnel`.
- **`npm audit` shows warnings:** don't run `npm audit fix --force`. It installs old versions that break the app.

## Accounts

Everyone is identified by an ID, which the app creates when they tap **Get started**. An email is optional. Linking one keeps the same ID, and lets people get back in on another phone. Without an email, the garage can only be opened on that phone.

The app runs without accounts. To turn them on:

1. Copy `.env.example` to `.env` and fill in the Supabase URL and publishable key. Never commit `.env`.
2. In Supabase, under **Authentication > Sign In / Providers**, turn on **Allow anonymous sign-ins** and **Confirm email**.
3. Make sure the "Change email address" and "Reset password" emails contain `{{ .Token }}`, because the app asks for a code.
4. Restart with `npx expo start -c`.

The phone always works from its own copy, and `SyncProvider` keeps that in step with Supabase. Changes made offline are sent later.

## Check your changes

```
npm test
npm run typecheck
npm run lint
```

## Build an Android app

This needs a free Expo account and makes an APK you can install:

```
npx eas-cli@latest build -p android --profile preview
```

## Where things are

| Path | What it holds |
| --- | --- |
| `src/app` | The screens, one file each |
| `src/components` | Shared pieces, such as cards, buttons, the gauge and the car drawing |
| `src/theme/tokens.ts` | Every colour, type size and space |
| `src/data` | The parts, emergency guides and vehicle list |
| `src/lib` | The rules: service status, fuel, reminders and dates |
| `src/lib/storage.ts` | Saving data on the phone |
| `src/lib/sync.ts`, `src/lib/remote.ts` | Keeping the phone and Supabase in step |
| `src/state` | The garage and the signed-in account |
| `tests` | Automated tests |

## Still to do

- [ ] New logo, app icon, splash screen and opening animation (plain GREG lettering for now)
- [ ] Have a mechanic review the service intervals (they follow general research, and 2 are not set)
- [ ] Agree a places search service for launch (it uses free community servers for now, set in `src/lib/places.ts`)
- [ ] Send account emails from GREG's own address (Supabase's built-in email is only for testing)
- [ ] Decide what GREG Pro includes (nothing can be bought yet)
- [ ] Use driving habits in the service dates (they are saved but change nothing yet)
