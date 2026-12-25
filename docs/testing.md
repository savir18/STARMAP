# How Starloom is tested

Four layers. The first three run on every pull request or every week without anyone asking. The last needs people.

| Layer | What it answers | Command (in `web/`) |
|---|---|---|
| Unit tests | Is the maths right? | `npm test` |
| Browser checks | Does each feature do what it says, on a desktop and a phone? | [see Development](development.md#browser-checks) |
| **Stress tests** | What happens on a bad day? | `npm run stress` |
| **Hostile data** | Can text from outside become code? Part of the stress tests | `npm run stress -- hostile` |
| **Design checks** | Does every screen keep the [design rules](design.md)? About 5 minutes | `npm run design` |
| **People** | Can someone new find their way? | [The user test](user-testing.md) |

## Stress tests

They try to break the site on purpose. Build and serve it first:

```bash
npm run build
node scripts/live/sample.mjs dist/data && node scripts/offline-list.mjs
npx vite preview --port 4173 &
npm run stress                 # all of them: about 45 minutes
npm run stress -- monkey soak  # or only some
```

| Test | What it does | What counts as a failure |
|---|---|---|
| `monkey` | Random taps, drags, keys, typing, turning the phone and pressing Back, hundreds of times over | Any error, or not finding the way back to the map |
| `soak` | Opens and closes every page and view, round after round | Memory, page elements, listeners or graphics contexts that keep growing; a map that keeps the processor busy when left alone |
| `network` | Every data file missing, cut off, replaced by a Wi-Fi sign-in page, or unreachable, one at a time. Then a slow line and a slow phone | The rest of the site stops working; the title page takes over 6 s or the stars over 20 s |
| `storage` | The browser's storage blocked, full, or holding rubbish from an old version | Any page that does not open |
| `inputs` | Odd searches, impossible dates, the poles, broken and hostile links | Errors, "NaN" on the screen, a script from a link that runs, a common name that search misses |
| `layout` | 30 screens and the title page, on 8 screen sizes, in 9 languages | Anything cut off, covered, off the screen, or too small to tap |
| `access` | The [axe](https://github.com/dequelabs/axe-core) rules for WCAG 2.2 AA on every screen, a walk by keyboard alone, double-size text, reduced motion | Any broken rule, focus that is lost or can't be seen |

Results go to `stress-out/`: one JSON file for each test, and a screenshot of each fault. They also run on GitHub every Saturday night (**Actions → Stress tests**, where you can start them by hand).

**Replaying the monkey.** A failure prints its seed and its last steps. `node scripts/stress/monkey.mjs 180 3 phone` plays seed 3 on the phone again.

### What they have found

| Found by | Fault | Now |
|---|---|---|
| `soak` | Satellites kept about 21 MB each time it was opened; Planets kept its page too | Let go on closing |
| `soak` | Opened a second time, each button of the hologram answered twice, so "How to build it" opened and shut at once | Listeners go with the visit |
| `storage` | Damaged badges or tallies stopped the whole site from starting | Only what still makes sense is read |
| `monkey` | Escape did not leave a tour | Escape leaves whatever is going on, one thing at a time |
| `layout` | On small phones and phones held sideways, tall panels ran off the top | Panels scroll |
| `access` | Closing a panel lost the keyboard's place, and panels had no close button | They have one, and go back to where you were |
| `inputs` | A misspelt name, or "north star", found nothing | Search knows other names and offers the nearest spelling |
| filming the README pictures | A hologram picture of exactly 300 pixels was stretched to twice its height | Its height is checked as well as its width |
| reading the keys | Ctrl+C turned off the constellation lines | Shortcuts ignore Ctrl, Alt and Cmd |

## What machines can't tell

Real phone sensors, VR lenses, headsets, a plastic hologram pyramid, narration voices and Google sign-in need hands. Translations need native speakers. Whether any of it is *clear* needs [people](user-testing.md).
