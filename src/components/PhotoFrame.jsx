import { useState } from "react";
import { ImageIcon } from "./Icons";

// Photo with a gray placeholder when there is no image or it fails to load.
// Size and shape come from className, e.g. "h-44 w-full rounded-3xl".
export default function PhotoFrame({
  src,
  alt = "",
  className = "",
  children,
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-[#f4f4f2] ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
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
