/**
 * The web config of the Firebase project that keeps accounts (Firebase console, Project settings, Your apps).
 * These values are public by design: what protects the data is firestore.rules.
 * While this is null there is no sign-in button and everyone plays as a guest.
 */
export interface FirebaseConfig { apiKey: string; authDomain: string; projectId: string; appId: string }
export const FIREBASE = {
  apiKey: 'AIzaSyCXmVBScPE9zySfwoYVbJq7DuPnJAB2lsI',
  authDomain: 'prima-vista-d609ec.firebaseapp.com',
  projectId: 'prima-vista-d609ec',
  appId: '1:863145755165:web:412de3cec74706bbd57cf4',
} as FirebaseConfig | null;
