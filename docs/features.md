# Features

Direct links go after the site address, for example `https://savir18.github.io/STARMAP/#satellites`.

The bar on the left has two parts: the ways of seeing the sky, and four tabs.

On a phone the tabs sit at the bottom, and the button at the top that names your view opens the list of views. Layers and Time are the round buttons at the lower right, and the name at the lower left opens the small map. A card opens as a few lines: tap **Show more** or pull it up; pull it down to fold it or put it away.

| Tab | Holds | Link |
|---|---|---|
| **Discover** | Satellites, planets, famous objects, hologram, VR, calendar, news, your sky, offline use | `#discover` |
| **Learn** | Tours, Sky school, things to try, teachers' plans, narration voice | `#learn` |
| **Games** | Daily challenge, star hunt and quizzes | `#games` |
| **Badges** | Your logbook and profile | `#badges` |

## The sky

| Feature | Where | Link |
|---|---|---|
| Sky map: the whole sky on one page | Left bar | `#map` |
| Planetarium: look around freely | Left bar | `#planetarium` |
| Tonight: your horizon, place and time | Left bar | `#tonight` |
| Search: everything in the sky (names, other names, near spellings, Messier, NGC/IC, Gaia ids) and on the site (tours, lessons, games, pages, settings, cities) | Top bar and title page; `/` or Ctrl+K anywhere | |
| Find stars by brightness, distance, colour, motion | Top right, or `f` | |
| Time travel, ±100,000 years along each star's motion | Time, or `t` | |
| Red light, to protect night vision | Left bar, or `r` | |

The Milky Way behind the stars is the added light of the two billion stars in Gaia DR4 fainter than magnitude 8, in the colours Gaia measured (made a little stronger). See [data-pipeline.md](data-pipeline.md#the-milky-way).

### Tonight
- **Where**: the first time, your browser asks for your location; the GPS button asks again. The position is rounded to about a kilometre and stays on your device. Or pick one of 48 cities.
- **When**: opened by day it goes to nightfall; otherwise it follows the clock. The place button sets any date and time.
- **Which way**: on a phone the view turns to face the way you do, and **Follow phone** keeps turning with you. On an iPhone, hold it flat for a second first so it can find north. Compasses point to magnetic north, which in most places is within a few degrees of true north.
- The hills, trees and observatory are made up. The colours of the sky, the Sun and the Moon follow the real time and place.

## 3D

Open **3D** in the left bar; the strip at the bottom (at the top on a phone) switches between these.

### Nearby stars (`#3d`)
Every star within 50 parsecs (163 light-years), at its measured distance. Thin stems show how far a star is above or below the plane of the rings. Behind them are the farther naked-eye stars and the Milky Way in Gaia's light. Tap a star, then fly to it. Left alone, the view turns slowly.

### Constellations in depth (`?play=depth`)
Shows a constellation as seen from Earth, then moves the camera to the side to show how far apart its stars are. Distances marked "about" are less certain. Stars whose distance isn't known well enough are left out, and the card says how many.

### Satellites (`#satellites`)
Every satellite in CelesTrak's active list (about 17,000), around a real Earth with the correct day and night.

- **LEO, MEO, GEO, HEO** show one kind of orbit. LEO is below 2,000 km. GEO means one orbit a day, including slightly tilted ones. HEO is any strongly stretched orbit (eccentricity 0.25 or more), or one higher than GEO.
- **Show by job** switches groups on and off: space stations, Starlink, OneWeb, navigation, weather, science and so on.
- **Above me now** keeps those at least 10° above your horizon.
- Tap a satellite, or search by name or catalogue number, for its height, speed, orbit and the next times you can see it. A pass counts as visible when the satellite is 10° up and in sunlight while your sky is dark (Sun more than 6° down).
- **Ride along** follows it. The spacecraft drawn there is a simple stand-in, far bigger than life.
- Time runs live, at 1 minute a second or at 10 minutes a second.

Positions use the standard SGP4 model. They are good to a few kilometres for a few days, and get worse the further you move time from today.

### Planetary systems (`#planets`)
About 6,500 confirmed planets from the NASA Exoplanet Archive, grouped by star. Orbits have their measured size, shape and period. The green band is where a planet gets roughly the right warmth for liquid water (1.1 to 0.36 times Earth's sunlight).

- **Orbits** shows the system moving, with sizes and gaps eased so that everything can be seen. **True distances** draws orbits, star and planets at one scale; what is too small to see is a dot. **True sizes** lines the planets up beside the edge of their star, all at one scale, with Earth for comparison.
- **Our Solar System** can be opened the same way.
- **Names.** Planets are lettered in the order they were found, starting at b (the star itself is "a"). Planets found together are lettered from the star outwards. A few also have names approved by the International Astronomical Union, such as Dimidium for 51 Peg b; those are listed in `OFFICIAL` in `web/src/worlds/data.ts`, checked against the [IAU's table](https://iauarchive.eso.org/public/themes/naming_exoplanets/).
- Each planet's card says what it would be like there: your weight, how big its star looks, how long a year is.

What is not real, and is said on the page: stars and planets are drawn bigger than life; very spread-out systems have their gaps squeezed; planets start at made-up points of their orbits; surface colours are a guess from size and temperature.

### Objects (`#objects`)
Thirty-two famous stars, clusters, nebulae, galaxies and black holes in 3D beside their photographs, with two simulations: Andromeda meeting the Milky Way, and Betelgeuse exploding. The pictures on the cards are the models themselves.

Black holes (Sagittarius A*, M87* and Gaia BH3) bend the light of the stars behind them. The first two have a glowing disc of gas, brighter on the side that turns towards you. The bending follows the simple formula for light passing a mass; it is not a full simulation of relativity.

### Hologram (`?play=hologram`)
Any object, the whole sky or the nearby stars, laid out for a clear plastic pyramid, a three-sided box, one leaning sheet, or a see-through display. It gives the sizes to cut, a pattern to print and a video to save. See [hologram.md](hologram.md) for what you need.

### Films (`#films`)
Five simulations and three tours as films, to watch or to download in 1080p or 4K, and every 3D object as a 4K picture and video. The simulations have a plain note on how real they are. Pictures and videos open in a viewer on top of the page.

**4K quality** (in Layers) draws everything on the site at 3840 pixels or more. Any view of the sky or of an object can be saved as a 4K picture. See [films.md](films.md).

### Scale of the universe (`?play=scale`)
Twelve narrated steps from Earth to the observable universe, or a free slider.

## What's coming up

- **Space calendar** (title page, and `?play=calendar`): eclipses, Moon phases, planets at their best, close meetings, planet line-ups (four or more bright planets up together), meteor showers and seasons, for your place. Each can be shown on the sky or added to your own calendar.
- **Space news** (`#news`): headlines that link to their publishers, and the next launches with a countdown.

## Learn and play

In the **Learn**, **Games** and **Badges** tabs, and on the title page.

- Four guided tours and four Sky school lessons, read aloud if you like. Each stop shows where it is on the sky, then its model up close. Every tour can be taken in VR
- Daily challenge, constellation quiz, higher or lower, light time machine, star hunt
- Your birthday star, meteor showers, make your own constellation
- **The Moon tonight** (`?play=moon`): its phase now and on every day of a month, rising and setting for your place, the next full and new Moon, and a button that shows it in the sky. South of the equator it is drawn the other way up, as you see it
- **You on other worlds** (`?play=worlds`): your age and next birthday on each planet, what something weighs there and how high you would jump
- **Listen to the sky** (`?play=listen`): a line sweeps over the stars in view and each plays a note. Blue stars are high, red ones low, bright ones loud
- 43 badges, kept in the logbook. Tap one to see how to earn it and how far along you are. The violet ones are rare
- A profile with a name, an emblem and a rank, after signing in with Google, which is optional ([how it works](accounts.md))
- Share cards: a picture of your birthday star, score, constellation, badges or profile

**For teachers** (`?play=teach`): seven lesson plans with timings and buttons that open the right activity, printable worksheets with an answer key, and a projector mode with bigger text.

## Phones and headsets

- **Point your phone at the sky** names what is behind the phone.
- **Phone VR** shows one picture per eye for a VR box. Pick the kind of box (cardboard, plastic, or no lenses), then fine-tune the eye distance, field of view and lens correction. Look at a star for a moment to learn its name; look down for a menu that starts and steers a tour, moves time or goes back.
- **VR headset**: in a headset's own browser, open **Discover → Virtual reality** and choose "Enter with the headset". You stand under a dome of the real sky with the Milky Way, with hills round the horizon. On a tour the object rises out of the sky in front of you. Point at a star for its name; the thumbstick moves time. A menu at waist height starts guided tours, lights up constellations and opens a room of nearby stars you can walk around.

## Offline

**Discover → Take it offline** (`?play=offline`) downloads the site for use with no internet.

| Size | Stars | About |
|---|---|---|
| Light | brightest 62,000 | 14 MB |
| Standard | 475,000 | 40 MB |
| Everything | 3.1 million | 197 MB |

A download can be stopped and goes on where it left off. It is checked file by file, and small updates are fetched by themselves. Satellites, news and launches stay as they were at the last connection, and Wikipedia's text and photos need the internet. **Install the app** (in the same place, and on the title page) gives it an icon of its own. Without the download, pages you have already opened still work offline.

## Languages

English, Hindi, Bengali, Tamil, Telugu, Spanish, French, German and Portuguese, chosen at the top of the title page or under Layers. Tour stories, lessons, object articles and names drawn on the sky are still in English. The translations were written by an AI and need checking by native speakers: see [languages.md](languages.md).

## Keyboard

`/` search · `1`–`5` views · `c` constellations · `n` names · `m` deep-sky objects · `g` grid · `r` red light · `f` find · `l` layers · `t` time · `space` play time · `?` help · `Esc` close

## Nothing leads off the site

No link opens another site or another tab, except the button that asks for a star on GitHub. Wikipedia articles, headlines, 4K pictures and videos open in a window on top of the page (`web/src/ui/inside.ts`), and sources are named in plain text. `web/tests/inside.test.ts` and the browser checks fail if a link to another site appears.

## Sky guides (`/guide/`)

Pages to read, outside the map: [savir18.github.io/STARMAP/guide](https://savir18.github.io/STARMAP/guide/). One for each of the 88 constellations and each famous object, and one each for tonight's sky, eclipses, meteor showers, Moon phases, the nearest and brightest stars, the Blaze Star, Gaia DR4, black holes, satellites, planets of other stars, VR, teachers and embedding. They are in English.

**Share** on an object or a constellation gives the address of its page, which has a picture and words of its own for the preview. `?see=ori` opens a constellation in the live sky (any of the [three-letter names](https://en.wikipedia.org/wiki/IAU_designated_constellations)), and `?see=ori&in=3d` shows it from the side.

**On your own website.** Copy the code from the [embed page](https://savir18.github.io/STARMAP/guide/embed/).
