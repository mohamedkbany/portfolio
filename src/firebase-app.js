import { initializeApp } from "firebase/app";
import { FIREBASE_CONFIG } from "./firebase-meta";

const host = window.location.hostname;
const authDomain = host === "localhost" || host === "127.0.0.1" ? "mohamedkbany.vercel.app" : host;
export const app = initializeApp({ ...FIREBASE_CONFIG, authDomain });
