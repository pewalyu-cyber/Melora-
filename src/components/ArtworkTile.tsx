import React, { useState } from 'react';
import { Disc3, ListMusic, Mic2, Music2 } from 'lucide-react';

export interface ArtworkTileProps {
  src?: string;
  alt: string;
  className?: string;
  rounded?: string;
  variant?: 'song' | 'album' | 'artist' | 'playlist';
}

export function ArtworkTile({
  src,
  alt,
  className = 'w-12 h-12',
  rounded = 'rounded-xl',
  variant = 'song',
}: ArtworkTileProps) {
  const [failed, setFailed] = useState(false);

  const Icon =
    variant === 'artist'
      ? Mic2
      : variant === 'album'
        ? Disc3
        : variant === 'playlist'
          ? ListMusic
          : Music2;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#1d1d22] via-[#121216] to-[#0a0a0d] border border-white/[0.08] flex items-center justify-center shrink-0 ${rounded} ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center text-[#71717a] w-full h-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.08),transparent_65%)]">
          <Icon className="w-[42%] h-[42%] max-w-9 max-h-9 stroke-[1.5]" />
        </div>
      )}
    </div>
  );
}
