// Browser checks for the guided tours, search across the site, the star count and Tonight's place and time.
export async function checkTours(page, { check, wait, out, prefix }) {
  const shot = (n) => page.screenshot({ path: `${out}/${prefix}-${n}.png` });
  const click = (s) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) throw new Error(`missing ${q}`); e.click(); }, s);
  const until = async (f, ms = 45000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await page.evaluate(f)) return true; await wait(250); } return false; };
  const phone = prefix === "phone";
  // the voice would set the pace, and here there is none
  await page.evaluate(() => { const v = document.querySelector("#tour-voice"); if (!v.hidden && v.getAttribute("aria-pressed") !== "false") v.click(); window.starmap.start("learn"); });
  await wait(300);
  check(`${prefix}: tours: each has a picture and a VR button`, await page.evaluate(() => { const c = [...document.querySelectorAll("#tour-list .tour-card")]; return c.length === 4 && c.every((x) => x.querySelector("img") && x.querySelector("[data-vr-tour]")); }));
  await shot("50-learn");
  const showing = () => !!document.querySelector(".ts-film, .ts-still") || !document.querySelector("#tourstage .ts-model")?.hidden;
  await click('[data-tour="deep"]'); await wait(400); await click("#tour-play");
  const up = await until(() => document.body.classList.contains("tour-close") && document.querySelector("#tourstage").classList.contains("up"));
  check(`${prefix}: tours: the stop's model fills the screen`, up && await page.evaluate(showing), await page.evaluate(() => document.querySelector("#tour-title").textContent));
  await wait(2200); await shot("51-tour-model");
  const card = await page.evaluate(() => { const r = document.querySelector("#tourcard").getBoundingClientRect(); return { in: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, facts: document.querySelectorAll("#tour-facts > div").length, dots: document.querySelectorAll("#tour-dots button").length, tall: r.height / innerHeight }; });
  check(`${prefix}: tours: the words fit beside it, with figures and a button for each stop`, card.in && card.facts >= 2 && card.dots === 7 && card.tall < 0.62, JSON.stringify(card));
  await click('#tour-dots [data-stop="3"]'); await wait(500);
  check(`${prefix}: tours: a dot jumps to its stop, and the model makes way`, await page.evaluate(() => document.querySelector("#tour-title").textContent === "Sagittarius A*" && !document.body.classList.contains("tour-close")));
  check(`${prefix}: tours: a stop drawn live comes up too`, await until(() => document.body.classList.contains("tour-close")));
  await wait(3500); await shot("52-tour-live");
  await click("#tour-vr"); await wait(500);
  check(`${prefix}: tours: the VR button offers this tour in VR`, await page.evaluate(() => !document.querySelector("#vrsheet").hidden && document.querySelector('input[name="vrmode"]:checked').value === "deep" && document.querySelector("#tourcard").hidden));
  await page.keyboard.press("Escape"); await wait(900);
  check(`${prefix}: tours: nothing is left on the sky afterwards`, await page.evaluate(() => document.querySelector("#tourstage").hidden && !document.querySelector(".ts-film") && !/tour/.test(document.body.className)));

  // search, from the map and from a full-screen page
  const bar = async (q) => { await page.evaluate(() => { window.starmap.pages.close(); document.querySelector("#hub-close").click(); window.starmap.setView("map"); }); await wait(150); await page.click("#search", { count: 3 }); await page.keyboard.press("Backspace"); if (q) await page.type("#search", q); await wait(300); return page.$$eval("#results [role=option]", (l) => l.map((x) => x.children[1].textContent)); };
  const none = await bar("");
  check(`${prefix}: search: offers something before you type`, none.length >= 5, none.slice(0, 3).join(", "));
  await shot("53-search");
  const seen = {}; for (const [q, want] of [["tours", "Highlights of the sky"], ["deep space", "Wonders of deep space"], ["daily", "Daily challenge"], ["iss", "Satellites around Earth"], ["delhi", "Delhi"], ["red light", "Red light"], ["sirius", "Sirius"], ["m31", "Andromeda Galaxy (M31)"]]) { const l = await bar(q); seen[q] = l[0]; check(`${prefix}: search: “${q}”`, q === "m31" ? /M31/.test(l[0]) : l[0] === want, l.slice(0, 3).join(" | ")); }
  await bar("delhi"); await page.keyboard.press("Enter"); await wait(700);
  check(`${prefix}: search: a city shows its sky`, await page.evaluate(() => location.hash === "#tonight" && /Delhi/.test(document.querySelector("#place-text").textContent)));
  await page.evaluate(() => { window.starmap.pages.open("news"); }); await wait(900); await page.keyboard.press("/"); await wait(400);
  const over = await page.evaluate(() => document.querySelector("#searchall").open && document.activeElement?.id === "all-search");
  await page.type("#all-search", "higher or"); await wait(250); await shot("54-search-anywhere"); await page.keyboard.press("Enter"); await wait(700);
  check(`${prefix}: search: opens over any page with / and goes where you pick`, over && await page.evaluate(() => !document.querySelector("#searchall").open && document.querySelector("#page").hidden && !document.querySelector("#quizcard").hidden));
  await click("#quiz-exit").catch(() => {}); await wait(300);

  // Tonight: dark when it is opened by day, and the place chosen by hand is kept
  await page.evaluate(() => { const c = document.querySelector("#city"); c.value = "12.9165,79.1325"; c.dispatchEvent(new Event("change")); window.starmap.setView("map"); document.querySelector("#now").click(); }); await wait(200);
  await page.evaluate(() => window.starmap.setView("horizon")); await wait(700);
  check(`${prefix}: tonight: shows a dark sky, whatever the hour`, await page.evaluate(() => /now|tonight/.test(document.querySelector("#place-text").textContent)), await page.$eval("#place-text", (e) => e.textContent));
  const chips = await page.evaluate(() => [...document.querySelectorAll(".place-chips > *")].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
  check(`${prefix}: tonight: GPS and the other buttons fit`, chips.length >= (prefix === "phone" ? 2 : 3) && chips.every(Boolean), JSON.stringify(chips));
  const clear = await page.evaluate(() => [...document.querySelectorAll(".place-chips > *")].filter((e) => e.offsetParent).every((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }));
  check(`${prefix}: tonight: none of its buttons covers another`, clear);
  await shot("55-tonight");
  // GPS, with a position made up for the test: Jantar Mantar, Delhi. On the phone a made-up compass too, facing due east.
  const ctx = page.browserContext(), site = new URL(page.url()).origin;
  await ctx.overridePermissions(site, ["geolocation"]); await page.setGeolocation({ latitude: 28.6271, longitude: 77.2166 });
  if (phone) await page.evaluate(() => { const real = window.__realMedia = window.matchMedia; window.matchMedia = (q) => (/coarse/.test(q) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real.call(window, q)); if (DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission = async () => "granted"; window.__compass = setInterval(() => { for (const t of ["deviceorientation", "deviceorientationabsolute"]) dispatchEvent(new DeviceOrientationEvent(t, { alpha: 270, beta: 90, gamma: 0, absolute: true })); }, 60); });
  await click("#gps-btn");
  const found = await until(() => /Delhi/.test(document.querySelector("#place-text").textContent) && !document.querySelector("#gps-btn").classList.contains("busy"), 15000);
  check(`${prefix}: tonight: GPS brings the sky to where you are`, found && await page.evaluate(() => { const o = window.starmap.cam.observer; return Math.abs(o.latDeg - 28.63) < 0.02 && Math.abs(o.lonDeg - 77.22) < 0.02 && document.querySelector("#gps-btn").getAttribute("aria-pressed") === "true"; }), await page.$eval("#place-text", (e) => e.textContent));
  if (phone) { await wait(2600); const az = await page.evaluate(() => { clearInterval(window.__compass); window.matchMedia = window.__realMedia; return ((-window.starmap.cam.centre.lon % 360) + 360) % 360; }); check("phone: tonight: turns to the way the phone faces", Math.abs(az - 90) < 3, az.toFixed(1)); await shot("55-tonight-gps"); }
  await ctx.clearPermissionOverrides();

  // the title page: search and the star count
  await page.evaluate(() => { document.querySelector(".brand").click(); }); await wait(500);
  const top = await page.evaluate(() => { const a = document.querySelector(".lp-nav .by-star"), r = a.getBoundingClientRect(), s = document.querySelector("#intro-search").getBoundingClientRect(), nav = document.querySelector(".lp-nav"); return { star: r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0, to: a.href, search: s.width > 200, over: nav.scrollWidth <= innerWidth + 1 }; });
  check(`${prefix}: title page: the star button and search are at the front`, top.star && top.search && top.over && top.to === "https://github.com/savir18/STARMAP", JSON.stringify(top));
  await page.evaluate(() => document.querySelector("#intro-search").scrollIntoView({ block: "center" })); await wait(200);
  await page.click("#intro-search"); await page.type("#intro-search", "scale of"); await wait(300); await shot("56-title-search"); await page.keyboard.press("Enter"); await wait(700);
  check(`${prefix}: title page: its search opens what you pick`, await page.evaluate(() => document.querySelector("#intro").hidden || document.querySelector("#intro").classList.contains("leaving")) && await page.evaluate(() => !document.querySelector("#scaleview").hidden));
  await page.keyboard.press("Escape"); await wait(300);
  if (phone) check("phone: nothing sticks out sideways", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.evaluate(() => { localStorage.removeItem("starmap.recent"); for (const i of document.querySelectorAll("#search, #intro-search, #all-search")) { i.value = ""; } window.starmap.setView("planetarium"); });
}
