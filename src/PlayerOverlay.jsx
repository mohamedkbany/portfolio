import { playbackStep } from "./traffic-policy";
import { useEffect, useRef, useState } from "react";
import { ytId, thumb, thumbFallback } from "./youtube";
import { trackWatch, setWatchFlush, beaconEvent, trackMeasuredView, trackVideoOpen } from "./analytics";
import { WA } from "./App";

let apiPromise = null;
function loadYT() {
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      if (window.YT && window.YT.Player) return resolve(window.YT);
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    });
  }
  return apiPromise;
}

const isMp4Url = (u) => /\.mp4(\?|$)/i.test(u || "");

export default function PlayerOverlay({ video, suggestions = [], onClose, onPick }) {
  const isMp4 = isMp4Url(video.url);
  const mountRef = useRef(null);
  const wrapRef = useRef(null);
  const playerRef = useRef(null);
  const [ended, setEnded] = useState(false);
  const watchRef = useRef(0);
  const reportedRef = useRef(false);
  const endedRef = useRef(false);
  const playbackRef = useRef({ seconds: 0, position: 0, at: performance.now(), playing: false });
  const countedRef = useRef(false);
  const playbackId = useRef(crypto.randomUUID());
  const closedRef = useRef(false);
  const lastTick = useRef(0);
  const ar = typeof document !== "undefined" && document.documentElement.dir === "rtl";
  const next = suggestions.filter((s) => s && (s.id || s.url) !== (video.id || video.url) && s.url !== video.url).slice(0, 3);
  // The WhatsApp button inside the player carries the video's own name, so a
  // message that comes from the site already says which piece was watched.
  const waEnded = video.title
    ? `https://wa.me/201025510624?text=${encodeURIComponent(`Hello! I just watched "${video.title}" on your portfolio and I'd like to make something like it.`)}`
    : WA;

  function sample(position, playing) {
    playbackRef.current = playbackStep(playbackRef.current, position, performance.now(), playing, document.visibilityState === "visible");
    watchRef.current = playbackRef.current.seconds;
    if (!countedRef.current && watchRef.current >= 5) {
      countedRef.current = true;
      trackMeasuredView(video, watchRef.current, playbackId.current);
    }
  }
  // Hide the floating WhatsApp button while the player is open so it never covers the player or the end panel.
  useEffect(() => {
    document.body.classList.add("player-open");
    return () => document.body.classList.remove("player-open");
  }, []);

  useEffect(() => {
    const hidden = () => { if (document.visibilityState !== "visible") playbackRef.current.playing = false; };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, []);

  function reportWatch(completed, followed) {
    if (reportedRef.current) return;
    reportedRef.current = true;
    if (watchRef.current >= 2) trackWatch(video, watchRef.current, completed, followed);
  }

  // Flush watch depth when the tab hides/closes mid-play (session clock calls this).
  useEffect(() => {
    setWatchFlush(() => {
      if (reportedRef.current) return;
      if (watchRef.current >= 2) {
        reportedRef.current = true;
        beaconEvent("video_watch", {
          videoId: video.id || video.url || "",
          title: video.title || "",
          category: video.category || "",
          seconds: watchRef.current,
          completed: endedRef.current,
          followed: false,
        });
      }
    });
    return () => setWatchFlush(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video]);

  // Create the player once. Fullscreen is opt-in (the ⤢ button): requesting it on
  // open swallowed the first click on the close button in some browsers.
  useEffect(() => {
    if (isMp4) {
      return () => {
        if (document.fullscreenElement) { try { document.exitFullscreen().catch(() => {}); } catch (e) {} }
      };
    }
    let cancelled = false;
    loadYT().then((YT) => {
      if (cancelled || !mountRef.current) return;
      playerRef.current = new YT.Player(mountRef.current, {
        videoId: ytId(video.url),
        playerVars: { autoplay: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: (e) => {
            try { e.target.unMute(); e.target.setVolume(100); e.target.playVideo(); } catch (err) {}
          },
          onStateChange: (e) => {
            try {
              if (e.data === 1) { e.target.unMute(); }
              if (e.data === 0) { setEnded(true); endedRef.current = true; }
            } catch (err) {}
          },
        },
      });
      window.__mkPlayer = playerRef.current;
    });
    // A YouTube Short loops, so it never sends the "ended" state. Treat reaching
    // the end of its own duration (or the playhead jumping back to the start) as
    // the end of the video: pause it and show the end card.
    const watchTick = setInterval(() => {
      try {
        const p = playerRef.current;
        if (!p || !p.getPlayerState) return;
        // Keep a looping Short silent while the end card is up: the embed can
        // restart itself, so pause it on every tick until the card is dismissed.
        if (endedRef.current) { if (p.getPlayerState() === 1) { try { p.pauseVideo(); } catch (e) {} } return; }
        const t = p.getCurrentTime ? p.getCurrentTime() : 0;
        const dur = p.getDuration ? p.getDuration() : 0;
        sample(t, p.getPlayerState() === 1);
        if (dur > 1 && !endedRef.current && (t >= dur - 0.6 || (lastTick.current > 1 && t < lastTick.current - 1))) {
          try { p.pauseVideo(); } catch (e) {}
          setEnded(true); endedRef.current = true;
        }
        lastTick.current = t;
      } catch (e) {}
    }, 500);
    return () => {
      cancelled = true;
      clearInterval(watchTick);
      try { playerRef.current && playerRef.current.destroy(); } catch (e) {}
      playerRef.current = null;
      if (document.fullscreenElement) {
        try { document.exitFullscreen().catch(() => {}); } catch (e) {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap video when a suggestion is picked.
  useEffect(() => {
    if (!isMp4 && playerRef.current && playerRef.current.loadVideoById) {
      setEnded(false);
      endedRef.current = false;
      lastTick.current = 0;
      try {
        playerRef.current.loadVideoById(ytId(video.url));
        playerRef.current.unMute();
      } catch (e) {}
    }
  }, [video.url]);

  function close() {
    if (closedRef.current) return;
    closedRef.current = true;
    reportWatch(endedRef.current, false);
    onClose();
    if (document.fullscreenElement) {
      try { document.exitFullscreen().catch(() => {}); } catch (e) {}
    }
  }
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") closeRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function toggleFullscreen() {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      try { document.exitFullscreen().catch(() => {}); } catch (e) {}
      return;
    }
    if (el.requestFullscreen) { try { el.requestFullscreen().catch(() => {}); } catch (e) {} }
  }

  return (
    <div className={ended ? "lightbox has-ended" : "lightbox"} onClick={close}>
      <div className="lightbox-inner player-shell" ref={wrapRef} onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-head">
          {video.title ? <p className="lightbox-title">{video.title}</p> : <span className="lightbox-title" />}
          <div className="player-actions">
            <button className="fs-btn" onClick={toggleFullscreen} aria-label="Fullscreen" title="Fullscreen">⤢</button>
            <button className="close" onClick={close} aria-label="Close" title="Close">✕</button>
          </div>
        </div>
        <div className={(video.type === "short" ? "player short" : "player") + (ended ? " is-ended" : "")}>
          {isMp4 ? (
            <video
              className="mp4-mount"
              src={video.url}
              autoPlay
              controls
              playsInline
              onTimeUpdate={(e) => sample(e.currentTarget.currentTime, !e.currentTarget.paused && !e.currentTarget.seeking)}
              onEnded={() => { setEnded(true); endedRef.current = true; }}
              onPlay={() => { setEnded(false); endedRef.current = false; }}
              onPause={(e) => sample(e.currentTarget.currentTime, false)}
              onSeeking={() => { playbackRef.current.playing = false; }}
            />
          ) : (
            <div ref={mountRef} className="yt-mount" />
          )}
          {ended && (
            <div className="ended-overlay ended-contact">
              <p className="ended-contact-line">{ar ? "عجبك اللي شفته؟ خلينا نعمل حاجة زيك." : "Like what you saw? Let's create yours."}</p>
              <a className="cta ended-cta ended-wa-cta" href={waEnded} target="_blank" rel="noreferrer">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.2 1.2-1.7 1.2-.4.1-1 .1-1.6-.1-.4-.1-.9-.3-1.5-.5-2.6-1.1-4.3-3.8-4.4-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.4-.1.7.2.3.8 1.4 1.8 2.2 1.3 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.4.1.1.1.7-.1 1.3z"/></svg>
                <span>{ar ? "كلمني على واتساب" : "Let's talk on WhatsApp"}</span>
              </a>
              {next.length > 0 && (
                <div className="ended-suggest">
                  {next.map((s, i) => (
                    <button key={(s.id || s.url) + i} className="ended-suggest-card" onClick={() => { reportWatch(true, true); trackVideoOpen(s); onPick(s); }}>
                      <img src={thumb(s.url)} onError={thumbFallback} alt={s.title || "video"} />
                      {s.title && <span>{s.title}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
