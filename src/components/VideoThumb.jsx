import { useState } from "react";
import { thumb, thumbFallback } from "../youtube";

const isMp4 = (u) => /\.mp4(\?|$)/i.test(u || "");

// Renders a portfolio thumbnail with async decoding and subtle hover motion,
// plus a silent inline video preview on desktop hover for self-hosted MP4 pieces.
export default function VideoThumb({ url, alt, className = "" }) {
  const [hoverMp4, setHoverMp4] = useState(false);
  const src = thumb(url);
  const canHoverVideo = isMp4(url);

  return (
    <span
      className={"vthumb-media " + className}
      onMouseEnter={canHoverVideo ? () => setHoverMp4(true) : undefined}
      onMouseLeave={canHoverVideo ? () => setHoverMp4(false) : undefined}
    >
      {src && <img src={src} onError={thumbFallback} alt={alt || "video"} loading="lazy" decoding="async" />}
      {canHoverVideo && hoverMp4 && (
        <video
          className="vthumb-hover-vid"
          src={url}
          muted
          autoPlay
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
        />
      )}
    </span>
  );
}
