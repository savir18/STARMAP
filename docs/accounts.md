# Accounts (Google sign-in)

**Off by default.** Until you add settings, the site shows no sign-in and downloads no sign-in code.

When on, people can sign in with Google to keep badges, home-made constellations and their best star-hunt score across devices. Nobody needs an account to use the site.

## Turning it on

1. At https://console.firebase.google.com, create a project (the free Spark plan is enough; Analytics is not needed).
2. **Authentication → Sign-in method**: enable Google.
3. **Authentication → Settings → Authorized domains**: add `savir18.github.io`.
4. **Firestore Database**: create a database in production mode, then paste [`firestore.rules`](../firestore.rules) into the Rules tab and publish.
5. **Project settings → Your apps → Web**: register an app and copy `apiKey`, `authDomain`, `projectId` and `appId` into `web/src/account/config.ts`.

These four values are not secrets; every visitor's browser sees them. The rules in step 4 are what keep each person's data private, so don't skip them.

Then test for real: sign in, earn a badge, sign in on a second device, and delete the account.

## What is stored

Firebase keeps the person's Google name, email and picture link. Firestore keeps one document per person with badges, badge counts, constellations and the best score. The birthday, class name and place never leave the device.

"Delete my account" removes both. If you turn this on, you are responsible for that data: add a short privacy page, and be careful with school classes, since rules for children's accounts vary by country.

## How syncing works

The two copies are joined, so nothing earned on either is lost. A constellation deleted while signed in stays deleted. The logic is in `src/account/progress.ts`.
