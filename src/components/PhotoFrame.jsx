import { useEffect, useState } from "react";
import { loadPhoto } from "../services/apiClient";
import { ImageIcon } from "./Icons";

// Photo with a gray placeholder when there is no image or it fails to load.
// Size and shape come from className, e.g. "h-44 w-full rounded-3xl".
// src is a normal image URL, or an "/api/..." photo path that must be fetched with the access token.
export default function PhotoFrame({
  src,
  alt = "",
  className = "",
  children,
}) {
  const [failedSrc, setFailedSrc] = useState("");
  const [loaded, setLoaded] = useState({ src: "", url: "" });
  const needsToken = Boolean(src?.startsWith("/api/"));

  useEffect(() => {
    if (!needsToken) return;
    let cancelled = false;
    loadPhoto(src)
      .then((url) => !cancelled && setLoaded({ src, url }))
      .catch(() => !cancelled && setFailedSrc(src));
    return () => {
      cancelled = true;
    };
  }, [src, needsToken]);

  const url = needsToken ? (loaded.src === src ? loaded.url : "") : src;

  return (
    <div className={`relative overflow-hidden bg-[#f4f4f2] ${className}`}>
      {url && failedSrc !== src ? (
        <img
          src={url}
          alt={alt}
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-neutral-400">
          <ImageIcon />
        </div>
      )}
      {children}
    </div>
  );
}
