import { useEffect, useState } from "react";
import { ADMIN_EMAIL } from "./firebase-meta";

const OAUTH_CLIENT_ID = "341838685083-r2tvhqlr82mqnhtlqg0a5tr2apgv2nlf.apps.googleusercontent.com";

export function isOwnerUser(u) {
  return !!(u && u.emailVerified && u.email && u.email.toLowerCase() === ADMIN_EMAIL);
}

// Owner tools (reorder arrows, delete buttons, the sector strip) stay OFF even
// for a signed-in owner until they are switched on deliberately from the admin
// panel. Signing in alone must never put editing controls on the public site.
const TOOLS_KEY = "mk_owner_tools";
export function ownerToolsEnabled() {
  try { return localStorage.getItem(TOOLS_KEY) === "1"; } catch { return false; }
}
export function setOwnerToolsEnabled(on) {
  try {
    if (on) localStorage.setItem(TOOLS_KEY, "1"); else localStorage.removeItem(TOOLS_KEY);
    window.dispatchEvent(new Event("mk-owner-tools"));
  } catch {}
}

export function useOwner() {
  const [owner, setOwner] = useState(false);

  useEffect(() => {
    let alive = true;
    let unsub = null;

    const attachAuth = () => {
      if (!ownerToolsEnabled()) {
        setOwner(false);
        return;
      }
      import("./firebase-client")
        .then(({ auth, onAuthStateChanged }) => {
          if (!alive) return;
          setOwner(isOwnerUser(auth.currentUser) && ownerToolsEnabled());
          if (!unsub) {
            unsub = onAuthStateChanged(auth, (u) => {
              if (alive) setOwner(isOwnerUser(u) && ownerToolsEnabled());
            });
          }
        })
        .catch(() => {});
    };

    attachAuth();
    window.addEventListener("mk-owner-tools", attachAuth);
    window.addEventListener("storage", attachAuth);
    return () => {
      alive = false;
      if (unsub) unsub();
      window.removeEventListener("mk-owner-tools", attachAuth);
      window.removeEventListener("storage", attachAuth);
    };
  }, []);

  return owner;
}

// Silent Google sign-in for the owner only (prompt=none: no screen is ever shown to a visitor).
export function startOwnerAutoSignIn() {
  try {
    const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem("mk_owner_state", state);
    localStorage.setItem("mk_owner_nonce", nonce);
    sessionStorage.setItem("mk_owner_next", location.pathname + location.search);
    const p = new URLSearchParams({
      client_id: OAUTH_CLIENT_ID,
      redirect_uri: location.origin + "/",
      response_type: "id_token",
      scope: "openid email profile",
      state, nonce,
      prompt: "none",
      login_hint: ADMIN_EMAIL,
    });
    location.href = "https://accounts.google.com/o/oauth2/v2/auth?" + p.toString();
  } catch {}
}

// Runs at load. Only acts on a response to a request we started (state must match).
export function consumeOwnerRedirect() {
  try {
    if (!location.hash || !/[#&](id_token|error)=/.test(location.hash)) return false;
    const savedState = localStorage.getItem("mk_owner_state");
    if (!savedState) return false;
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.get("state") !== savedState) return false;
    const savedNonce = localStorage.getItem("mk_owner_nonce");
    localStorage.removeItem("mk_owner_state");
    localStorage.removeItem("mk_owner_nonce");
    const next = sessionStorage.getItem("mk_owner_next") || "/";
    sessionStorage.removeItem("mk_owner_next");
    history.replaceState(null, "", next);
    const idToken = params.get("id_token");
    if (!idToken) return true;
    const payload = JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.nonce !== savedNonce) return true;
    if (!payload.email_verified || String(payload.email || "").toLowerCase() !== ADMIN_EMAIL) return true;
    import("./firebase-client")
      .then(({ auth, signInWithCredential, GoogleAuthProvider }) =>
        signInWithCredential(auth, GoogleAuthProvider.credential(idToken))
      )
      .catch(() => {});
    return true;
  } catch { return false; }
}
