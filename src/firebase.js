import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { FIREBASE_CONFIG, ADMIN_EMAIL, CV_DOC, FB_PROJECT_ID, FB_API_KEY } from "./firebase-meta";

const host = window.location.hostname;
const authDomain = (host === "localhost" || host === "127.0.0.1") ? "mohamedkbany.vercel.app" : host;
const app = initializeApp({ ...FIREBASE_CONFIG, authDomain });
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export { ADMIN_EMAIL, CV_DOC, FB_PROJECT_ID, FB_API_KEY };
