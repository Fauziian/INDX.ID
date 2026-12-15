"use client";

import React, { CSSProperties, useEffect, useRef, useState } from "react";

interface ProductPhotoProps {
  src: string;
  alt: string;
  className?: string;
  imgStyle?: CSSProperties;
  fallbackSrc?: string;
}

const SAFE_DEFAULT_PHOTO = "/images/products/beras-premium.jpg";

/**
 * Menampilkan foto asli komoditas secara langsung tanpa terjebak skeleton opacity-0
 * (menangani cached images lewat ref.complete & menyediakan fallback berlapis).
 */
export function ProductPhoto({
  src,
  alt,
  className = "",
  imgStyle,
  fallbackSrc = SAFE_DEFAULT_PHOTO,
}: ProductPhotoProps) {
  const [imgSrc, setImgSrc] = useState(src);
  const [loaded, setLoaded] = useState(false);
  const [failedAll, setFailedAll] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setImgSrc(src);
    setFailedAll(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    }
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#EFEDE8]">
      {!loaded && !failedAll && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#EFEDE8] via-[#F5F4F0] to-[#E6E4DD]"
        />
      )}

      {failedAll ? (
        <div className="flex h-full w-full items-center justify-center bg-[#EFEDE8] px-3 text-center text-[11px] font-medium text-[#666660]">
          {alt}
        </div>
      ) : (
        <img
          ref={imgRef}
          src={imgSrc}
          alt={alt}
          decoding="async"
          referrerPolicy="no-referrer"
          style={imgStyle}
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (imgSrc !== fallbackSrc) {
              setImgSrc(fallbackSrc);
            } else if (imgSrc !== SAFE_DEFAULT_PHOTO) {
              setImgSrc(SAFE_DEFAULT_PHOTO);
            } else {
              setFailedAll(true);
            }
          }}
          className={`relative z-[1] ${className}`}
        />
      )}
    </div>
  );
}
