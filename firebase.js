// Firebase Web SDK setup for Project B. Web config is public client configuration;
// access control must be enforced by Firestore Security Rules.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyAYwa2EZidT8ERc4HzSQIymjZC29VWNYYo',
  authDomain: 'finalproject-3bb9c.firebaseapp.com',
  projectId: 'finalproject-3bb9c',
  storageBucket: 'finalproject-3bb9c.firebasestorage.app',
  messagingSenderId: '459501059142',
  appId: '1:459501059142:web:e642ee5782133e8157de47',
  measurementId: 'G-36VL29T7Q1'
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const firestore = getFirestore(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
export { onAuthStateChanged, signInWithPopup, signOut };

let functionsPromise;
export async function callFunction(name, data) {
  if (!functionsPromise) {
    functionsPromise = import('https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js')
      .then(({ getFunctions }) => getFunctions(firebaseApp, 'asia-east1'));
  }
  const [functions, { httpsCallable }] = await Promise.all([
    functionsPromise,
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js')
  ]);
  return httpsCallable(functions, name)(data);
}
