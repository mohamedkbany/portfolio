import { useEffect, useRef, useState } from "react";
import { thumb, thumbFallback, ytId } from "../youtube";

const isMp4 = (u) => /\.mp4(\?|$)/i.test(u || "");
const HOVER_DELAY_MS = 350;
const YT_ORIGIN = "https://www.youtube-nocookie.com";

// Browsers refuse audio until the visitor has touched the page (click, scroll,
// tap or key). Track that once for the whole site: previews opened before it
// stay muted, previews opened after it ask for sound. If the browser still
// refuses, the preview keeps playing silently instead of breaking.
const interactionListeners = new Set();
let interacted = false;
function canPlaySound() {
  if (interacted) return true;
  try {
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) interacted = true;
  } catch {
    /* userActivation unavailable: rely on our own flag */
  }
  return interacted;
}
function markInteracted() {
  if (canPlaySound()) return;
  interacted = true;
  interactionListeners.forEach((fn) => fn(true));
}
if (typeof window !== "undefined") {
  ["pointerdown", "keydown", "touchstart", "wheel"].forEach((ev) =>
    window.addEventListener(ev, markInteracted, { passive: true, capture: true })
  );
  window.addEventListener("scroll", markInteracted, { passive: true, capture: true });
  if (typeof document !== "undefined") {
    document.addEventListener("scroll", markInteracted, { passive: true, capture: true });
  }
}

// Only one preview may play at any moment across the whole page: whichever card
// claims the slot last wins, and every other card drops its preview immediately.
const claims = new Set();
let activeClaim = null;
function claimPreview(key) {
  activeClaim = key;
  claims.forEach((fn) => fn(key));
}
function releasePreview(key) {
  if (activeClaim !== key) return;
  activeClaim = null;
  claims.forEach((fn) => fn(null));
}

function sendToFrame(frame, func) {
  if (!frame || !frame.contentWindow) return;
  try {
    frame.contentWindow.postMessage(JSON.stringify({ event: "command", func, args: [] }), YT_ORIGIN);
  } catch {
    /* cross-origin postMessage refused: the preview keeps its current sound state */
  }
}

// Local mp4 previews are played directly, so sound can be requested with a real
// play() promise: when the browser blocks it we fall straight back to muted.
function HoverMp4({ url, sound }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = !(sound && canPlaySound());
    const p = v.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        v.muted = true;
        const retry = v.play();
        if (retry && typeof retry.catch === "function") retry.catch(() => {});
      });
    }
  }, [sound]);
  return (
    <video
      ref={ref}
      className="vthumb-hover-vid"
      src={url}
      muted={!sound}
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
    />
  );
}

// Renders a portfolio thumbnail with async decoding and subtle hover motion.
// Desktop: hovering a card for a beat starts a YouTube preview (controls off,
// loops), one card at a time, and leaving the card stops it at once. The preview
// is silent until the visitor has interacted with the page; after that it asks
// YouTube to unmute and falls back to muted if the browser refuses. Touch
// devices have no hover, so the card sitting in the middle of the viewport
// previews itself, always muted.
//
// The hover target is the card's media wrapper (the element that also holds the
// play badge), not the thumbnail span alone: the play badge sits on top of the
// image, so listening on the span would stop the preview the moment the pointer
// crossed onto the badge.
export default function VideoThumb({ url, alt, className = "" }) {
  const [preview, setPreview] = useState(false);
  const [hoverMp4, setHoverMp4] = useState(false);
  const [sound, setSound] = useState(() => canPlaySound());
  const hostRef = useRef(null);
  const frameRef = useRef(null);
  const timerRef = useRef(null);
  const [key] = useState(() => "vt-" + Math.random().toString(36).slice(2));
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const src = thumb(url);
  const id = ytId(url);
  const canHoverVideo = isMp4(url);
  const canPreview = !!id;

  // Keep every card in sync with the single active claim.
  useEffect(() => {
    const sync = (active) => setPreview(active === key);
    claims.add(sync);
    return () => {
      claims.delete(sync);
      releasePreview(key);
    };
  }, [key]);

  // Follow the page-wide "has the visitor interacted yet" flag.
  useEffect(() => {
    const sync = (active) => setSound(active);
    interactionListeners.add(sync);
    return () => interactionListeners.delete(sync);
  }, []);

  // Hover lives on the card's media wrapper so the play badge counts as part of
  // the card.
  useEffect(() => {
    if (!canPreview && !canHoverVideo) return;
    const host = hostRef.current;
    const target = (host && host.parentElement) || host;
    if (!target) return;
    const enter = () => {
      if (canHoverVideo) setHoverMp4(true);
      if (!canPreview) return;
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => claimPreview(key), HOVER_DELAY_MS);
    };
    const leave = () => {
      if (canHoverVideo) setHoverMp4(false);
      clearTimeout(timerRef.current);
      releasePreview(key);
    };
    target.addEventListener("mouseenter", enter);
    target.addEventListener("mouseleave", leave);
    return () => {
      target.removeEventListener("mouseenter", enter);
      target.removeEventListener("mouseleave", leave);
      clearTimeout(timerRef.current);
      releasePreview(key);
    };
  }, [canPreview, canHoverVideo, key]);

  // Ask the embed to unmute once it is actually playing. Repeated a couple of
  // times because the player ignores the command until its API is ready; every
  // attempt is harmless and the last one wins.
  useEffect(() => {
    if (!preview || !sound || !canPreview) return;
    const timers = [500, 1100, 1900].map((ms) => setTimeout(() => sendToFrame(frameRef.current, "unMute"), ms));
    return () => timers.forEach(clearTimeout);
  }, [preview, sound, canPreview]);

  // Touch/small screens: preview the card that owns the middle of the screen.
  useEffect(() => {
    if (!canPreview || typeof IntersectionObserver === "undefined" || typeof window.matchMedia !== "function") return;
    if (window.matchMedia("(hover: hover)").matches) return;
    const host = hostRef.current;
    const el = (host && host.parentElement) || host;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.75) claimPreview(key);
          else releasePreview(key);
        });
      },
      { threshold: [0, 0.75, 1] }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      releasePreview(key);
    };
  }, [canPreview, key]);

  return (
    <span ref={hostRef} className={"vthumb-media " + className}>
      {src && <img src={src} onError={thumbFallback} alt={alt || "video"} loading="lazy" decoding="async" />}
      {canHoverVideo && hoverMp4 && <HoverMp4 url={url} sound={sound} />}
      {canPreview && preview && (
        <iframe
          ref={frameRef}
          className="vthumb-hover-vid vthumb-hover-frame"
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&playsinline=1&loop=1&playlist=${id}&iv_load_policy=3&disablekb=1&fs=0&enablejsapi=1&origin=${encodeURIComponent(origin)}`}
          title={alt || "video preview"}
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          tabIndex={-1}
          aria-hidden="true"
          frameBorder="0"
        />
      )}
    </span>
  );
}
