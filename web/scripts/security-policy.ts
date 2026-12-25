/**
 * The site's content security policy: which places the browser may load from, run code from and send to. GitHub Pages cannot send
 * headers, so it goes into the page itself. If a mistake elsewhere ever let foreign text become markup, the browser would still
 * refuse to run it or to send anything away. Only the built site has it: the development server needs scripts of its own.
 */
import type { Plugin } from "vite";
import { FIREBASE, type FirebaseSettings } from "../src/account/config";

export function policy(signIn: FirebaseSettings | null): string {
  const wiki = "https://upload.wikimedia.org https://thumb.wikimedia.org", films = "https://raw.githubusercontent.com";
  const google = signIn ? " https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com" : "";
  return Object.entries({
    "default-src": "'none'",
    "script-src": `'self'${signIn ? " https://apis.google.com" : ""}`,
    "style-src": "'self' 'unsafe-inline'", // colours and positions are set from the page's own code
    "img-src": `'self' data: blob: ${wiki} ${films}`,
    "media-src": `'self' blob: ${films}`,
    "font-src": "'self' data:",
    "connect-src": `'self' blob: https://en.wikipedia.org https://api.github.com ${films}${google}`,
    "worker-src": "'self'",
    "manifest-src": "'self'",
    "frame-src": signIn ? `https://${signIn.authDomain}` : "'none'",
    "object-src": "'none'",
    "base-uri": "'none'",
    "form-action": "'none'",
  }).map(([k, v]) => `${k} ${v}`).join("; ");
}

export const securityPolicy: Plugin = {
  name: "security-policy", apply: "build",
  transformIndexHtml: { order: "post", handler: (html) => html.replace(/(<meta charset="utf-8" \/>)/, `$1\n  <meta http-equiv="Content-Security-Policy" content="${policy(FIREBASE)}" />`) },
};
