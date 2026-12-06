import React, { useEffect, useMemo, useRef } from 'react';
import { Mic2 } from 'lucide-react';
import { getActiveLyricIndex, parseLyrics } from '../utils/lyricsParser';

interface LyricsViewProps {
  lyricsText?: string;
  currentTime: number;
  onSeek: (seconds: number) => void;
}

export function LyricsView({ lyricsText, currentTime, onSeek }: LyricsViewProps) {
  const { synced, lines } = useMemo(() => parseLyrics(lyricsText), [lyricsText]);
  const activeIndex = useMemo(
    () => (synced ? getActiveLyricIndex(lines, currentTime) : -1),
    [synced, lines, currentTime],
  );

  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (synced && activeIndex >= 0 && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [synced, activeIndex]);

  if (lines.length === 0) {
    return (
      <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6 py-10 space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-white/[0.06] flex items-center justify-center">
          <Mic2 className="w-5 h-5 text-[#a1a1aa]" />
        </div>
        <div className="text-base font-semibold text-[#f5f5f7]">Lyrics unavailable</div>
        <p className="text-xs text-[#9898a2] max-w-xs">
          Synchronized or plain lyrics have not been added for this track yet.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto melora-scroll px-2 sm:px-4 py-6 space-y-4">
      {lines.map((line, idx) => {
        const isActive = synced && idx === activeIndex;
        const isPast = synced && activeIndex >= 0 && idx < activeIndex;

        if (synced && line.time !== null) {
          return (
            <button
              key={`${idx}-${line.time}`}
              ref={isActive ? activeLineRef : undefined}
              type="button"
              onClick={() => onSeek(line.time as number)}
              className={`block w-full text-left font-display font-bold tracking-tight transition-all duration-300 rounded-xl px-3 py-1.5 ${
                isActive
                  ? 'text-2xl sm:text-3xl text-[#f5f5f7] scale-[1.01]'
                  : isPast
                    ? 'text-lg sm:text-xl text-white/35 hover:text-white/75'
                    : 'text-lg sm:text-xl text-white/50 hover:text-white/85'
              }`}
            >
              {line.text}
            </button>
          );
        }

        return (
          <p
            key={idx}
            className="font-display text-lg sm:text-xl font-semibold text-[#e4e4e7]/85 leading-relaxed px-3"
          >
            {line.text}
          </p>
        );
      })}
    </div>
  );
}
