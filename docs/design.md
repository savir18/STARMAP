# Design

"Mission Control": a spacecraft console over the sky. Thin lines, dark glass, one cyan for what you can use, one gold for what you are looking at.

## Type

| Font | Used for | Why |
| --- | --- | --- |
| **Unbounded** | The name, titles, names of stars and objects | Wide and round, like the lettering on an instrument panel |
| **Geist** | Everything you read, and all counts | Clear at small sizes; its 0 cannot be taken for an O |
| **DM Mono** | Measurements, catalogue numbers, small labels | Fixed width, and its zeros are slashed |

All three are free fonts (SIL Open Font License) and are served from the site itself. They are set once, as `--display`, `--font` and `--mono` at the top of [`style.css`](../web/src/style.css). Languages the fonts do not cover use the device's own.

## Colour

| Token | Colour | Use |
| --- | --- | --- |
| `--bg` | `#05090c` | The page |
| `--line`, `--line-strong` | `#1c2e3a`, `#2b4757` | Edges |
| `--text`, `--muted` | `#d8e3ea`, `#8fa5b3` | Words |
| `--accent` | `#3fd0e0` | What you can press, and what is on |
| `--gold` | `#f2b33d` | What you have chosen, and what is soon |

Every dark shade and every grey has the same blue-green hue (about 204°). Red-light mode swaps the tokens.

## Effects

All are in `web/src/fx`. They stop when out of sight, and people who ask for less motion get none.

| Effect | Where |
| --- | --- |
| Domain warping | The clouds behind the title page, and behind the tabs |
| God rays | Light that streams out from behind the title page's globe |
| Curl noise | The dust that drifts round it |
| ASCII preloader | The start-up screen: the globe in letters fills in as the stars load |
| Letter parallax | The headline and the closing word follow the mouse, near letters more than far ones |
| Magnetic buttons | Launch and Star lean towards the mouse, by 6 pixels at most |
| Spotlight hover | A light follows the mouse over cards and rows |
| Holo foil | Badges you have earned |
| Canvas textures | Clouds and grain behind the tabs, painted once by the page |

A device that cannot draw the title page's backdrop 24 times a second gets one still picture of it.

## Rules

| # | Rule | How it is kept |
| --- | --- | --- |
| 1 | Few alignment lines | One left edge a page: `--lp-edge` on the title page, `--edge` on full-screen pages |
| 2 | Meta tags and a preview picture | `node scripts/og.mjs` makes `og.png` from the real sky |
| 3 | 24 pictures a second or more | Slow movements run at 30. A device that can't keep up gets a still sky, not a juddering one |
| 4 | All shades the same hue | See above |
| 5 | Buttons on one line | |
| 6 | Eased gradients | Fades have seven stops along a smooth curve, so no edge shows |
| 7 | Slashed zeros in data | DM Mono |
| 8 | Overlapping things fade as a group | The page fades, not its parts |
| 9 | Highlights stick out | They reach past the words, and the words do not move |
| 10 | One design system | The tokens above |
| 11 | Keep the focus ring | Text boxes too |
| 12 | Nothing scrolls sideways | Choices wrap to a second row |
| 13 | No thin or tiny text | Nothing under 11 px; light weights only from 24 px |
| 14 | Urgency in words | "Tonight", "Tomorrow", "In 2 days"; switches say On and Off; quiz answers are ticked or crossed |
| 15 | Full screens in `svh` | Panels fit while a phone's address bar shows |
| 16 | Tinted shadows | Coloured buttons throw a shadow of their own colour |
| 17 | Hanging quotation marks | `.hangs` |
| 18 | On a phone, one thing at a time | One row at each end of the screen, four fifths of it for the sky, buttons at least 36 px, and long words folded behind **Show more** (`ui/phone.ts`) |

`npm run design` opens about 40 screens at three sizes and measures rules 5, 11, 12, 13 and 17 on each of them. It reads rules 2, 4, 6, 15 and 16 from the files. `node scripts/phone-checks.mjs` measures rule 18. The rest are kept by eye.
