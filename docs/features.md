# Features

Direct links go after the site address, for example `https://savir18.github.io/STARMAP/#satellites`.

## The sky

| Feature | Where | Link |
|---|---|---|
| Sky map: the whole sky on one page | Left bar | `#map` |
| Planetarium: look around freely | Left bar | `#planetarium` |
| Tonight: your horizon, place and time | Left bar | `#tonight` |
| Search: stars, constellations, Messier, NGC/IC, Gaia ids | Top bar, or `/` | |
| Find stars by brightness, distance, colour, motion | Top right, or `f` | |
| Time travel, ±100,000 years along each star's motion | Time, or `t` | |
| Red light, to protect night vision | Left bar, or `r` | |

There are 48 cities to choose from, or your own location.

## 3D

Open **3D** in the left bar; the strip at the bottom (at the top on a phone) switches between these.

### Nearby stars (`#3d`)
Every star within 50 parsecs (163 light-years), at its measured distance. Thin stems show how far a star is above or below the plane of the rings. Behind them are the farther naked-eye stars and the Milky Way's glow from Gaia star counts. Tap a star, then fly to it. Left alone, the view turns slowly.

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

- **Orbits** shows the system moving. **Side by side** lines the planets up at their true relative sizes, with Earth for comparison.
- **Our Solar System** can be opened the same way.
- **Names.** Planets are lettered in the order they were found, starting at b (the star itself is "a"). Planets found together are lettered from the star outwards. A few also have names approved by the International Astronomical Union, such as Dimidium for 51 Peg b; those are listed in `OFFICIAL` in `web/src/worlds/data.ts`, checked against the [IAU's table](https://iauarchive.eso.org/public/themes/naming_exoplanets/).
- Each planet's card says what it would be like there: your weight, how big its star looks, how long a year is.

What is not real, and is said on the page: stars and planets are drawn bigger than life; very spread-out systems have their gaps squeezed; planets start at made-up points of their orbits; surface colours are a guess from size and temperature.

### Objects (`#objects`)
Thirty-one famous stars, clusters, nebulae and galaxies in 3D beside their photographs, with two simulations: Andromeda meeting the Milky Way, and Betelgeuse exploding.

### Scale of the universe (`?play=scale`)
Twelve narrated steps from Earth to the observable universe, or a free slider.

## What's coming up

- **Space calendar** (title page, and `?play=calendar`): eclipses, Moon phases, planets at their best, close meetings, planet line-ups (four or more bright planets up together), meteor showers and seasons, for your place. Each can be shown on the sky or added to your own calendar.
- **Space news** (`#news`): headlines that link to their publishers, and the next launches with a countdown.

## Learn and play

Open **Play** in the left bar, or use the tiles on the title page.

- Guided tours and four Sky school lessons, read aloud if you like
- Daily challenge, constellation quiz, higher or lower, light time machine, star hunt
- Your birthday star, meteor showers, make your own constellation
- 38 badges, kept in the logbook. Tap one to see how to earn it and how far along you are. The violet ones are rare
- A profile with a name, an emblem and a rank, once [Google sign-in](accounts.md) is switched on
- Share cards: a picture of your birthday star, score, constellation, badges or profile

**For teachers** (`?play=teach`): seven lesson plans with timings and buttons that open the right activity, printable worksheets with an answer key, and a projector mode with bigger text.

## Phones and headsets

- **Point your phone at the sky** names what is behind the phone.
- **Phone VR** shows one picture per eye for a VR box. Set the eye distance, field of view and lens correction to suit the box.
- **VR headset**: in a headset's own browser, open Virtual reality (bottom of Tours) and choose "Enter with the headset". You stand under a dome of the real sky. Point at a star for its name; the thumbstick moves time; the trigger hides the constellation lines.
- **Install** it from the title page. After one visit it also works offline, with whatever was loaded before.

## Languages

English, Hindi and Spanish, chosen at the top of the title page or under Layers. Tours, lessons, object articles and names drawn on the sky are still in English.

## Keyboard

`/` search · `1`–`5` views · `c` constellations · `n` names · `m` deep-sky objects · `g` grid · `r` red light · `f` find · `l` layers · `t` time · `space` play time · `?` help · `Esc` close
