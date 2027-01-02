# Security

Reviewed on 2 January 2027.

## Who can see what

- Every personal table has row-level security: a signed-in person reads and changes only rows with their own user id. Signed-out visitors can read only the car list, parts list and emergency guides.
- A record must belong to the same person as its vehicle. The database enforces it, not only the app.
- Uploaded files are private, in a folder per person.
- `backend/test/supabase.test.js` attacks every table, view and file as another user. A new table makes that test fail until it is listed there.
- **New tables and functions start closed.** A migration has to grant access and add policies itself.

## Accounts

- Supabase Auth stores only a salted bcrypt hash of each password. GREG never stores a password, on the phone or in its own tables. Don't hash in the app as well: the hash would simply become the password.
- The login token is encrypted on the phone with a key in the keychain (`src/lib/vault.ts`).
- Account IDs, including `profiles.greg_id`, are never shown in the app. An ID identifies a person. It gives no access.
- Logging out or deleting the account also removes damaged copies, put-aside garages and the last map search.

## Input

- Checks that people see are in `src/lib/validate.ts`. `src/lib/clean.ts` removes hidden characters. The database has its own limits, because anyone can call the API without the app.

## Keys

- Only the publishable key goes in the app. Never put a secret or `service_role` key in the app or on GitHub.

## Before a public launch

- Turn on CAPTCHA for sign-ups. ID-only accounts are free to create, so a script could fill the database. The app needs a small change for it first.
- Turn on leaked-password protection (Supabase Pro plan).
- Set the server's minimum password length to 8 (Authentication, Sign In / Providers, Email).
