# Accounts (Google sign-in)

**On since 27 December 2026**, with the Firebase project `starloom-9ae6d`. To switch it off, set `FIREBASE` to `null` in `web/src/account/config.ts`; the site then shows no sign-in and downloads no sign-in code.

People can sign in with Google to create a profile, and to keep badges, home-made constellations and their best star-hunt score across devices. Nobody needs an account to use the site.

## Setting it up (or moving it to another project)

1. At https://console.firebase.google.com, create a project (the free Spark plan is enough; Analytics is not needed).
2. **Authentication → Sign-in method**: enable Google.
3. **Authentication → Settings → Authorized domains**: add `savir18.github.io`.
4. **Firestore Database**: create a database in production mode, then paste [`firestore.rules`](../firestore.rules) into the Rules tab and publish.
5. **Project settings → Your apps → Web**: register an app and copy `apiKey`, `authDomain`, `projectId` and `appId` into `web/src/account/config.ts`.

6. **Lock the key to the site**: in Google Cloud Console → APIs & Services → Credentials, open the browser key, set **Websites** to `https://savir18.github.io/*` and your project's `https://<project>.firebaseapp.com/*`, and limit it to the Identity Toolkit, Token Service and Cloud Firestore APIs.
7. **App Check** (optional): makes it harder for anything but the site to use your database.

These four values are not secrets; every visitor's browser sees them. The rules in step 4 are what keep each person's data private, so don't skip them.

Then test for real: sign in, create a profile, earn a badge, sign in on a second device, and delete the account.

If you published the rules before profiles were added (December 2026), publish them again: the older ones refuse to save a profile.

## Profiles

After the first sign-in, people are asked to create a profile: a name (the first name from Google is suggested, and can be changed), one of 12 emblems, a colour and a favourite constellation. The profile page adds a rank, which rises with badges, and some numbers. They can skip it, edit it, or share a picture of it.

Other visitors cannot see a profile (the owner of the Firebase project can). There is no list of people and no public page.

## What is stored

Firebase keeps the person's Google name, email and picture link. Firestore keeps one document per person with the profile, badges, badge counts, constellations and the best score. The birthday, class name and place never leave the device.

"Delete my account" removes both. The owner of the Firebase project is responsible for that data. The privacy page (`src/account/privacy.ts`, at `#privacy`) says all this to visitors: change it whenever what is stored changes. Be careful with school classes, since rules for children's accounts vary by country.

## How syncing works

The two copies are joined, so nothing earned on either is lost. A constellation deleted while signed in stays deleted. If a profile was changed on two devices, the latest change wins. Signing out saves everything, then takes the profile off that device. The logic is in `src/account/progress.ts` and `sync.ts`.

## Testing without Google

`FAKE_ACCOUNT=1` builds the site with stand-ins for Google and the database (`web/tests/fixtures/account/`). `scripts/account-check.mjs` uses that build to try signing in and out, two people on one device, being offline, and deleting an account. CI runs it too. It cannot test Google's own window or the Firestore rules.
