# Live data

Four files change from day to day. `web/scripts/live/fetch-live.mjs` makes them while the site is deployed, which happens on every push to `main` and once a day (01:17 UTC, 6:47 am in India).

| File | Source | Holds |
|---|---|---|
| `satellites.json` | [CelesTrak](https://celestrak.org) GP data: the `active` list plus groups that decide each satellite's job | Orbital elements, about 17,000 satellites |
| `exoplanets.json` | [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu), table `pscomppars` | About 6,500 planets and their stars |
| `news.json` | [Spaceflight News API](https://spaceflightnewsapi.net) | 40 headlines: title, publisher, time, link |
| `launches.json` | [Launch Library 2](https://thespacedevs.com/llapi) | The next 20 launches |

They are not in git. Browsers never contact these services: visitors read the copy on our own site, which is quicker, keeps visitors private and asks each source only about once a day.

## When a source fails

Each source is separate. After three tries the script keeps the copy from the live site. If there isn't one, it skips the file and the page says it could not load. A failed source never stops a deploy; look for a warning in the "Fetch satellites…" step of the run.

Each page shows how old its data is.

## Working on it

```bash
cd web
npm run live-data      # fetch the real files into public/data (needs those sites to be reachable)
npm run sample-data    # or make sample files: real famous satellites and planets, a made-up crowd
```

`scripts/live/satellites.mjs` and `extras.mjs` do the shrinking and are tested in `tests/satellites-data.test.ts` and `tests/live-data.test.ts`.

The **Live data check** workflow fetches everything for real, builds the site and opens the three pages in a browser. It runs on pull requests and every Monday, so a changed format shows up there first.

## GitHub pauses quiet schedules

GitHub switches off scheduled workflows in public repos after 60 days without a commit. The site keeps working with older data. To start it again, open Actions → Deploy website → Enable workflow, or push a commit.
