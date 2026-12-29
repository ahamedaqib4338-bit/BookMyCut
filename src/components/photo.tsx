"use client";

import Image from "next/image";
import { useState } from "react";

/** Unsplash resizes on its own CDN; other URLs (added by salon owners) are used as they are. */
const loader = ({ src, width }: { src: string; width: number }) =>
  src.startsWith("https://images.unsplash.com/") ? `${src}?auto=format&fit=crop&q=70&w=${width}` : src;

export function Photo({
  src,
  alt,
  sizes,
  className = "",
  preload,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  preload?: boolean;
}) {
  const [failed, setFailed] = useState("");
  if (!src || failed === src)
    return <span role="img" aria-label={alt} className="absolute inset-0 bg-gradient-to-br from-sand to-petal" />;
  return (
    <Image
      loader={loader}
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      preload={preload}
      onError={() => setFailed(src)}
      className={`object-cover ${className}`}
    />
  );
}
