// Tree-shakeable async entry point for Firebase Auth & Firestore.
// Importing named exports here (instead of `import("firebase/firestore")` directly)
// lets the bundler drop unused SDK modules while still keeping Firebase completely
// out of the initial homepage bundle.
export { db, auth } from "./firebase";
export {
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  addDoc,
  serverTimestamp,
  increment,
} from "firebase/firestore";
export { onAuthStateChanged, signInWithCredential, GoogleAuthProvider } from "firebase/auth";
