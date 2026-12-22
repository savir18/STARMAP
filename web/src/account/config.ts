// Google sign-in is off until this holds a Firebase web app's settings. docs/accounts.md explains how to get them.
// These values are not secrets: every visitor's browser sees them. What protects people's data is firestore.rules.
export interface FirebaseSettings { apiKey: string; authDomain: string; projectId: string; appId: string }
export const FIREBASE: FirebaseSettings | null = null;
