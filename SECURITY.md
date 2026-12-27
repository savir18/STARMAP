# Security

## Reporting a problem

Open the repo's **Security** tab and choose **Report a vulnerability**. If that button is missing, open an [issue](https://github.com/savir18/STARMAP/issues) that says you found a security problem, without the details, and you will be asked for them in private.

Only the version on the [live site](https://savir18.github.io/STARMAP/) is supported.

## What there is to protect

Starloom is a set of plain files. There is no server, no password and no payment. Your place, birthday, badges and settings stay in your browser. Signing in with Google is optional; [accounts.md](docs/accounts.md) says what it stores, and visitors can read the same at `#privacy`.

## How it is protected

| Risk | What stops it |
| --- | --- |
| Text from outside turning into code: satellite names, headlines, Wikipedia, shared links | All of it is shown as text. `npm run stress -- hostile` puts an attack into every one of these, also where a number or a date belongs, and opens every screen |
| A mistake that lets one through anyway | A [content security policy](web/scripts/security-policy.ts): the browser runs only the site's own code, and sends nothing to unknown addresses |
| Damaged or tampered saved data | Checked when it is read. The stress tests fill it with rubbish |
| A package with a known hole | `npm audit` runs every week and on every pull request. Install scripts are switched off on GitHub, and every package must match its fingerprint in the lock file |
| A build tool being swapped for a bad copy | Every GitHub Action is pinned to an exact copy. Building may only read; only the last step may publish. The build that goes live uses no shared cache |
| Mistakes in new code | GitHub's code scanner (CodeQL) on every pull request |
| Keys in the repo | GitHub's secret scanning, with push protection. The site needs no secret keys |
| Someone else's account | [`firestore.rules`](firestore.rules): each person can reach only their own document. Sign-in is refused inside another site's frame |

## Checked by hand

Last full check: 27 December 2026. It covered the site's code, sign-in and the database rules, the build and deploy steps, every package, and the whole history for forgotten keys. The database refused a stranger's request to list saved profiles.

## Known limits

- Anyone can sign in and use up the free database's daily allowance. Syncing would then stop until the next day; nothing on a device is lost and nothing is billed on the free plan. App Check makes this harder ([accounts.md](docs/accounts.md), step 7).
- Badges and home-made constellations stay in the browser after signing out, so on a shared computer the next person who signs in gets them too.

- GitHub Pages cannot send security headers, so the policy sits in the page. That way it cannot stop another site from showing Starloom in a frame.
- The policy allows inline styles, because positions and colours are set from code.
- Pages on `savir18.github.io` share one address, so another project there could read what Starloom keeps in the browser. A domain of its own would separate them.
