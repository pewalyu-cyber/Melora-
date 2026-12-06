import React from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAUpdate } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { updateAvailable, applyUpdate, dismissUpdate } = usePWAUpdate();

  if (isOnline && !updateAvailable) {
    return null;
  }

  return (
    <div className="px-4 pt-2.5 md:p-0 md:fixed md:top-4 md:right-6 z-40 flex flex-col md:items-end gap-2 pointer-events-none shrink-0">
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[#16161b]/95 backdrop-blur-xl border border-white/[0.12] px-3.5 py-2 text-xs font-medium text-[#e4e4e7] shadow-[0_12px_32px_rgba(0,0,0,0.6)]"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#a1a1aa] shrink-0" />
          <span>Offline mode — app shell cached; streaming requires internet</span>
        </div>
      )}

      {updateAvailable && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex items-center gap-2.5 rounded-xl bg-[#16161b]/95 backdrop-blur-xl border border-white/[0.14] px-3.5 py-2 text-xs text-[#f5f5f7] shadow-[0_12px_32px_rgba(0,0,0,0.6)]"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#d4d4d8] shrink-0" />
          <span className="font-medium">A new version of MELORA is ready</span>
          <button
            type="button"
            onClick={() => void applyUpdate()}
            className="px-2.5 py-1 rounded-lg bg-[#f5f5f7] hover:bg-white text-[#08080a] font-semibold transition-colors"
          >
            Update
          </button>
          <button
            type="button"
            onClick={dismissUpdate}
            aria-label="Dismiss update notification"
            className="p-1 rounded-lg text-[#9898a2] hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
