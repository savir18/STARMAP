// What happens to people's data, in plain words. Opens inside the site, and has an address of its own: #privacy.
// Change this whenever what is stored changes (progress.ts, firestore.rules).
import { openText } from "../ui/inside";

export const PRIVACY_HASH = "#privacy";
export const PRIVACY: [heading: string, lines: string[]][] = [
  ["The short version", [
    "You can use all of Starloom without an account. If you sign in, we keep only what is needed to save your profile and badges. There are no ads and no analytics, and nothing is sold or shared for marketing.",
  ]],
  ["Without an account", [
    "Your badges, settings, place, birthday and class name stay in your browser. Clearing this site's data in your browser removes them.",
    "The site is hosted by GitHub. Articles and photos come from Wikipedia, and 4K films from GitHub. As with any website, those services see your internet address when your browser asks for a file.",
  ]],
  ["If you sign in with Google", [
    "Google tells us your name, email address and the link to your picture. We never see your password.",
    "We also save your profile (name, emblem, colour and favourite constellation), your badges and the counts behind them, the constellations you made and your best star-hunt score.",
    "Your place, birthday and class name are never sent.",
  ]],
  ["Where it is kept", [
    "In Google Firebase, which runs the sign-in and the database. Google handles sign-ins in the United States, and keeps the internet addresses used to sign in for a few weeks, to stop abuse.",
    "Your browser remembers that you are signed in until you sign out.",
  ]],
  ["Who can see it", [
    "Other visitors can't: there are no public profiles and no list of people. Savir Ghai, who makes Starloom, can see the saved data as the owner of the project, and uses it only to run the site.",
  ]],
  ["Deleting it", [
    "Open your profile and choose “Delete my account”. Your saved data and your sign-in are removed at once from Starloom. Google can take up to 180 days to clear its backups. Badges on your device stay until you clear them.",
  ]],
  ["Younger visitors", [
    "If you are under 18, ask a parent or guardian before you sign in. Everything except saving across devices works without an account.",
  ]],
];
export const openPrivacy = (): void => openText("Privacy", PRIVACY, "Last changed 27 December 2026");
