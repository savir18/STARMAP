// The Firebase web app that Google sign-in uses; null switches sign-in off. docs/accounts.md explains how to get these.
// These values are not secrets: every visitor's browser sees them. What protects people's data is firestore.rules.
export interface FirebaseSettings { apiKey: string; authDomain: string; projectId: string; appId: string }
export const FIREBASE: FirebaseSettings | null = {
  apiKey: "AIzaSyCbhUwX3LZcLpgyvFj1vSHtv0WIz2RDNjs",
  authDomain: "starloom-9ae6d.firebaseapp.com",
  projectId: "starloom-9ae6d",
  appId: "1:260305085178:web:eaf21b7e431b4b3ea2df43",
};
