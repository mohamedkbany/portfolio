// Ultra-lightweight Firestore Lite entry point for public portfolio visitors.
// Drops ~380 KB of realtime SDK & WebSocket code (full Firestore + Auth only load for Admin/Owner).
import { getFirestore } from "firebase/firestore/lite";
import { app } from "./firebase-app";

export const db = getFirestore(app);
export {
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  addDoc,
  serverTimestamp,
  increment,
} from "firebase/firestore/lite";
