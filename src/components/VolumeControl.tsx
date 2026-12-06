import React, { useCallback, useRef, useState } from 'react';
import { Volume1, Volume2, VolumeX } from 'lucide-react';

interface VolumeControlProps {
  volume: number;
  isMuted: boolean;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  size?: 'compact' | 'expanded';
  className?: string;
}

export function VolumeControl({
  volume,
  isMuted,
  onChangeVolume,
  onToggleMute,
  size = 'compact',
  className = '',
}: VolumeControlProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const effectiveVolume = isMuted ? 0 : volume;
  const pct = Math.round(effectiveVolume * 100);

  const computeFromClientX = useCallback(
    (clientX: number) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const ratio = (clientX - rect.left) / rect.width;
      const clamped = Math.max(0, Math.min(1, ratio));
      onChangeVolume(Math.round(clamped * 100) / 100);
    },
    [onChangeVolume],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    computeFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    computeFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      setIsDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChangeVolume(Math.min(1, effectiveVolume + 0.05));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChangeVolume(Math.max(0, effectiveVolume - 0.05));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChangeVolume(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChangeVolume(1);
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault();
      onToggleMute();
    }
  };

  const VolumeIcon = effectiveVolume === 0 ? VolumeX : effectiveVolume < 0.5 ? Volume1 : Volume2;

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={isMuted || effectiveVolume === 0 ? 'Unmute audio' : 'Mute audio'}
        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full text-[#a1a1aa] hover:text-[#f5f5f7] hover:bg-white/[0.06] transition-colors shrink-0"
      >
        <VolumeIcon className="w-4 h-4" />
      </button>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${pct}%`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className={`group relative flex items-center touch-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-full ${
          size === 'expanded' ? 'flex-1 h-8' : 'w-24 sm:w-28 h-7'
        }`}
      >
        <div
          className={`relative w-full rounded-full bg-white/15 overflow-hidden transition-all duration-150 ${
            isDragging
              ? 'h-2 bg-white/25'
              : 'h-1.5 group-hover:h-2'
          }`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#d4d4d8] to-[#f5f5f7] transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-[#f5f5f7] shadow-[0_1px_6px_rgba(0,0,0,0.65)] pointer-events-none transition-transform duration-150 ${
            isDragging
              ? 'w-4 h-4 scale-110'
              : 'w-3 h-3 scale-90 opacity-0 group-hover:opacity-100 group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:scale-100'
          }`}
          style={{ left: `${pct}%` }}
        />
      </div>

      {size === 'expanded' && (
        <span className="w-9 text-right text-[11px] font-mono-nums text-[#a1a1aa] shrink-0">
          {pct}%
        </span>
      )}
    </div>
  );
}
