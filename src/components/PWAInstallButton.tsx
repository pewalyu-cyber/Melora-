import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'drawer';
  onAfterAction?: () => void;
}

export function PWAInstallButton({
  variant = 'sidebar',
  onAfterAction,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isInstalling, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleChromiumInstall = async () => {
    await install();
    onAfterAction?.();
  };

  if (isInstallable) {
    if (variant === 'compact') {
      return (
        <button
          type="button"
          onClick={() => void handleChromiumInstall()}
          disabled={isInstalling}
          aria-label="Install MELORA app"
          className="h-9 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-xs font-semibold text-[#f5f5f7] flex items-center gap-1.5 transition-colors disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{isInstalling ? 'Installing...' : 'Install'}</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void handleChromiumInstall()}
        disabled={isInstalling}
        aria-label="Install MELORA app"
        className="w-full py-2.5 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-xs font-semibold text-[#f5f5f7] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isInstalling ? 'Installing...' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        {variant === 'compact' ? (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            aria-label="Install MELORA on iOS"
            className="h-9 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-xs font-semibold text-[#f5f5f7] flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Install</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            aria-label="Install MELORA on iOS"
            className="w-full py-2.5 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-xs font-semibold text-[#f5f5f7] transition-colors flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Install App</span>
          </button>
        )}

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="melora-ios-install-title"
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#141418] border border-white/[0.1] p-6 shadow-2xl text-[#f5f5f7]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9898a2]">
                    MELORA App
                  </div>
                  <h3 id="melora-ios-install-title" className="text-lg font-semibold mt-1">
                    Install on iPhone or iPad
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="w-8 h-8 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-[#d4d4d8]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="mt-4 space-y-2.5 text-sm text-[#d4d4d8]">
                <li className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-white/10 text-xs font-semibold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Tap the <strong className="text-white inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Share</strong> button in Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-white/10 text-xs font-semibold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Scroll down and select <strong className="text-white">Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => {
                  setShowIOSGuide(false);
                  onAfterAction?.();
                }}
                className="mt-6 w-full py-2.5 rounded-xl bg-[#f5f5f7] hover:bg-white text-[#08080a] text-sm font-semibold transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
