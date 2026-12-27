# Changelog

## December 2026

### Security check
- The site, sign-in, database rules, build steps, packages and the repo's whole history were checked. No way in was found, and no secret had ever been committed
- Fixed: a saved badge count with an odd name, such as "constructor", could stop an account from syncing
- The build that goes live no longer uses the cache that other builds can write to
- The attack test now also puts bad text where numbers and dates belong

### The sky comes sooner
- On a slow phone line (1.6 Mbit/s, simulated) the first stars and constellations are there after about 3 seconds instead of 7, and the title page after 4 instead of 8. The brightest 2,173 stars come first, the fainter ones follow, and the finished sky is the same as before
- The same star data takes a quarter less to send, and not one digit is different
- Stars, names and constellation lines are asked for at once, before the program has arrived. Sign-in code and the offline helper wait until the stars are here
- On later visits the stars come straight from your device
- The offline download is 4.5 MB smaller

### Room to breathe on phones
- The sky fills over 80% of a phone's screen. The bar at the bottom is one row instead of two, and the views (Sky map, Planetarium, Tonight, 3D, Objects) open from one button at the top. Search, Layers and Time are single buttons, and the small map is a name you tap to open
- **Text folds away.** The card of a star, constellation, object or planetary system opens as a few lines: tap **Show more**, or pull it up. Pull it down to fold it, and once more to put it away. A tour's words fold too, so you can just watch
- The title page is a list of chapters you open, under three screens long. The calendar shows one line for each event until you tap it
- Guide pages open with their first part, and the rest is one tap away
- Fixed on phones: a planetary system's name was written over its picture, long tables in the guide were cut off, and in lists the labels ran into the words
- A tall window shows a whole 3D object, where its sides used to be cut off

### Honest distances for bright stars
- Some very bright stars dazzle Gaia, so their distances were wrong: Mintaka, in Orion's belt, was shown at 250 light-years and is really about 1,200 away. For 27 of them, such as Polaris and Algol, the map now uses the distance from Hipparcos; for the rest it says that the distance is not known

### Sky guides, sharing, and easier to find (#30)
- **A guide to the night sky**: 139 pages you can read without opening the map. All 88 constellations with a chart drawn from the real stars, how to find them and their stories; every object in 3D; tonight's planets, eclipses, meteor showers and Moon phases, worked out again each day; the nearest and the brightest stars, the Blaze Star, Gaia DR4, black holes, satellites, planets, VR, and a page for teachers
- **Share** on every object and constellation gives a link with its own picture and words
- **Put the sky on your own website** with one line of code
- Links can open a constellation in the live sky (`?see=ori`) or from the side (`?see=ori&in=3d`)
- After a finished tour or a few badges the site asks once, and only once, for a star on GitHub. Never in a classroom, and never when shown on another site
- Search engines get a full list of pages, and hear about changes
- A proper page for addresses that do not exist

### Sign-in greets you (#29)
- The first time you open the site, a card offers to sign you in with Google or carry on without an account. It is shown once; links to a particular view go straight there
- A sign-in button sits on the title page, under "Launch star map". Once you are signed in it opens your profile

### Sign in with Google (#28)
- **Sign in with Google**, if you like, to create a profile and keep your badges, constellations and best score on all your devices. Everything still works without an account
- **A privacy page** in plain words, inside the site and at `#privacy`: what is saved, where, who can see it and how to delete it
- The sign-in code loads when its button comes into view, so phones are less likely to block Google's window
- Fixed: closing an article, picture or video that was opened over a tab could close the tab too, and even leave the site

### Tabs open on top of Objects (#27)
- Fixed: Discover, Learn, Games and Badges opened behind the Objects page, and partly behind the constellation-in-depth and constellation-maker cards
- The daily challenge and Higher or lower start over the sky when you come from Objects
- A 3D object under an open tab is no longer drawn, which saves battery

### Easier to use, smoother, and a new typeface (#26)
- **Back goes up one level**, everywhere: from a tool to its page, from a page to the tab, from there to the sky, and only then out. The phone's back button, Escape and the crosses agree
- **Smooth changes**: the last view melts into the next, tabs slide the way you are going, panels grow out of the button that opened them, and pages open with their title at once
- **First visit**: a clearer title page and one hint that says how to look around
- A star's card starts in plain words: how far, and whether you can see it with your own eyes. The measurements are one tap below
- The Earth and the Milky Way are real pictures in the scale of the universe
- **New type**: Unbounded for titles and Geist for reading, in place of three older fonts
- **Seventeen design rules**, listed in [docs/design.md](docs/design.md) and measured by `npm run design`: one left edge, one hue, labels you can read, nothing hidden past the edge of a phone, focus rings on every box, switches that say On and Off, fades without edges
- The sky behind the title page and the twinkling in Tonight move twice as smoothly. A device that can't keep up gets a still sky instead of a juddering one
- A new preview picture when you share the link
- **A living title page**: warped clouds, light from behind the globe, drifting dust, letters that follow the mouse and buttons that lean towards it. The start-up screen draws the globe in letters
- Cards light up under the mouse, earned badges have holographic foil, and painted clouds lie behind the tabs
- **Security check of everything**, with the results in [SECURITY.md](SECURITY.md): a content security policy, a test that hides attacks in all outside data, builds with the least rights they need, and testing tools updated past known holes
- Fixed: damaged saved data about the hidden stars could stop the site from starting; names of voices and stars were not always treated as plain text; clearing old copies could have removed those of other sites on the same address
- Fixed: closing pages quickly on a slow device could lead off the site
- Fixed: names on 3D objects were cut off at the edge of the card

### Tours you can see, a real Milky Way, one search (#25)
- **Guided tours rebuilt**: each stop picks out its constellation, swings the sky over to it, then dives in until the object itself fills the screen, turning. Drag to turn it. Three figures sit under the story, the dots at the bottom jump to any stop, and nothing else is on the sky. New tour: **Wonders of deep space**
- **Tours in VR**: a VR button on every tour. The same pictures rise out of the sky at each stop, in phone VR and in headsets, and the neighbourhood tour can be taken in VR too. Headsets have hills round the horizon
- **The Milky Way is real**: the light of two billion Gaia DR4 stars, in colour, with its dust lanes and the Magellanic Clouds. On the sky map, in the planetarium, Tonight, 3D and VR
- **Tonight** has air and land: night, twilight and day skies, moonlight, hills and trees; stars fade, redden and twinkle near the horizon. Opened by day, it shows the sky at nightfall
- **Tonight follows you**: it uses your GPS position (it asks once, and remembers it on your device only), names the nearest city, and on a phone turns to face the way you do. "Follow phone" keeps turning with you. iPhones now find true compass directions
- **Search finds everything**: tours, lessons, games, pages, settings, badges and cities as well as the sky. It is on the title page too, and `/` or Ctrl+K opens it anywhere. It remembers your last five searches
- **Star count**: the title page shows how many people have starred the project on GitHub, with a button to add yours
- The Moon has its face, bright planets glow, and Andromeda, the Orion Nebula and others appear as pictures when you zoom in on them
- Fixed: links to `#discover`, `#learn`, `#games` and `#badges` opened the map instead
- Fixed: on a device without a speaking voice, as in some headsets, tours raced through their stories. The words now stay long enough to read

### True proportions (#24)
- Planetary systems have a new view, **True distances**: orbits, star and planets at one scale
- **True sizes** (was "Side by side") shows the star at its real size too: the Sun is ten times as wide as Jupiter
- In the Orbits view the star is clearly the largest thing, and small planets are no longer drawn nearly as big as giants
- TRAPPIST-1's star and planets are closer to their real proportions; Betelgeuse, Andromeda and the Large Magellanic Cloud corrected in the scale of the universe

### Everything stays on the site (#24)
- 4K pictures and videos open in a viewer inside the site: a 1080p copy plays at once and the 4K one takes over when it has loaded. Pictures zoom to their real pixels. The cross, Escape and the phone's back button close it.
- Downloads run in the page and show how far they are
- Wikipedia articles can be read in the site, with the maker and licence of each photo
- Stars show their Wikipedia summary and photo again: it had gone missing for every star with a 3D model
- Headlines open their summary in the site, with the address of the story to copy
- No link leads to another site any more, except the new card that says who made Starloom and asks for a star on GitHub. A test keeps it that way. Gone with them: the look-ups in SIMBAD, NASA's archive and CelesTrak, and the list of ESA films, whose addresses had stopped working

### Films and 4K (#23)
- **Films page** (`#films`): five films rendered from the Gaia data, to watch in 1080p or download in 4K: the Milky Way meeting Andromeda with 3 million stars, 3.5 million neighbours of the Sun going twice round the galaxy, a flight out of the solar neighbourhood, and two films of the sky in motion
- **Tours as 4K films**: the three guided tours, filmed through the real sky, with a cut to the 3D model at each stop
- **Every 3D object in 4K**: a picture and a video of each, with new renderers for galaxies, star clusters and nebulae that show far more than a browser can draw live
- **4K quality** setting for the whole site, and "Save this view" as a 4K picture for the sky and for any object, and "Film this view" as a 4K video for any object
- City lights on the night side of Earth in 4K
- 3D objects look better live too: a proper halo round the stars (its rays used to bunch into a line when seen from the side), planets you can make out on their dark side, names beside things instead of on top of them, and lines that stay visible on sharp screens
- Bigger Wikipedia photos, sharper pictures on the object cards, and star glows that no longer end in a square
- How it is all made, and what is measured and what is not: [docs/films.md](docs/films.md)
- The README tells you to clone one branch, which skips more than 1 GB of stars and films

### Stress tests and what they found (#22)
- **Stress tests** (`npm run stress`): random tapping, opening everything over and over, broken data files, full or damaged storage, odd input, eight screen sizes in nine languages, and accessibility. They run every Saturday. See [docs/testing.md](docs/testing.md)
- **User test**: [eight tasks](docs/user-testing.md) to try on five people
- **Search** knows other names ("north star", Indian names) and offers the nearest spelling ("betelguese")
- **Panels** have a close button, scroll on small screens, and go back to the tab you came from
- **Escape** leaves tours and games, one thing at a time
- README redone, with a banner and moving pictures
- Fixed: Satellites and Planets kept memory each time they were opened; damaged saved badges could stop the site from starting; hologram buttons could answer twice, and its picture could be stretched at one size; Ctrl+C turned off the constellation lines; the keyboard lost its place when a panel closed; many small faults on 320 px phones, phones held sideways and in Tamil, German and Portuguese

### Tabs, offline, holograms and more languages (#21)
- **Tabs**: Discover, Learn, Games and Badges, each with its own link, in place of one long Play menu
- **Take it offline**: download the site in one of three sizes and use it with no internet; stops and starts, checks each file and keeps itself up to date
- **Hologram**: any object, the sky or the nearby stars laid out for a clear pyramid, a box or a leaning sheet, with a pattern to print and a video to save
- **VR**: a look-down menu, presets for common boxes and smoother motion on phones; a menu, tours, the Milky Way and a room of stars in headsets
- **3D objects**: black holes bend light and have glowing discs, better star surfaces, M87* added, pictures of the models on the cards, a calmer galaxy collision
- **New**: the Moon tonight, your age on other worlds, listen to the sky
- **Languages**: Bengali, Tamil, Telugu, French, German and Portuguese, and the newer pages in Hindi and Spanish
- **Badges**: 43, up from 38
- Title page shortened; unused styles and old planning notes removed; issue forms added
- Fixed: "Show it in the sky" could sit behind the bar on phones; the calendar could list yesterday; the Moon was called full two days early; the comma in the title was cut off

### Planets, badges and profiles (#20)
- **Planetary systems** redrawn: rocky, icy, molten, ocean and banded planets, a glowing star, trails, a "Side by side" view, our own Solar System, planet names explained, and what it would be like to stand there
- **Badges**: 38, up from 19, in groups, with rare ones; tap one to see how to earn it and how far along you are
- **Profiles**, for when Google sign-in is switched on: name, emblem, colour, favourite constellation, rank and numbers. The Firestore rules changed
- Fixed: a medal could show without its gold when it appeared twice on the page

### Map fix (#19)
- Fixed: the star map and planetarium could go blank after opening the 3D pages a few times, mostly on phones

### Satellites, 3D, languages and VR (#18)
- **Satellites**: every active satellite around a real Earth, by orbit (LEO, MEO, GEO, HEO) and by job, with search, visible passes, "Above me now", ride-along and faster time
- **Planetary systems**: planets of other stars in motion, with the zone for liquid water
- **3D view**: Milky Way and distant stars behind the nearby ones, height stems, better star glow, a slow turn when idle, and a strip linking all the 3D views
- **Constellations in depth**: see a constellation from the side
- **Space news** and rocket launches
- **Languages**: Hindi and Spanish
- **VR headsets** through WebXR, and lens correction for phone VR
- **Calendar**: planet line-ups
- **48 cities**, up from 5
- **Google sign-in**, built but off until it is set up
- Data that changes daily is fetched by a daily deploy
- Fixed: the title-page calendar could take up to a minute to appear on slow devices
- Documentation rewritten
- MIT licence for the code

### Scale, sharing and teaching (#17)
- Scale of the universe, share cards, teacher mode with worksheets and projector mode

### Calendar and phone (#16)
- Space calendar, install as an app, point your phone at the sky

### Earlier
- #15 birthday star, meteor showers, make a constellation, medals
- #14 better narration
- #13 phone VR
- #12 search for constellations, clusters, NGC/IC and Gaia ids
- #11 renamed Starloom
- #10 stars down to magnitude 13 (7.3 million)
- #7–#9 simulations, Play & learn, title page motion
