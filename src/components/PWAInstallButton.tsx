import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'subtle';
}

export function PWAInstallButton({ variant = 'subtle' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showGuide]);

  // Hide once already running from the home screen
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'primary'
            ? 'inline-flex items-center gap-2 px-5 py-2.5 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex items-center gap-1.5 text-xs font-medium text-[#8F0C12] hover:text-[#6B080D] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Ajouter à l’écran d’accueil</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1917]/55 backdrop-blur-[2px] p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md bg-[#FBF9F5] border border-[#E2DBD0] p-7 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="Logo AZIZAGBASSA"
                  className="w-12 h-12 rounded-lg shrink-0 border border-[#E2DBD0]"
                />
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs uppercase tracking-[0.16em] text-[#7C5826]">
                    Installation sur téléphone
                  </p>
                  <h3 id="pwa-guide-title" className="font-serif text-xl sm:text-2xl font-semibold text-[#1B1917] leading-tight">
                    Mettre AZIZAGBASSA sur l’écran d’accueil
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer les instructions"
                className="p-1.5 text-[#5C564E] hover:text-[#1B1917] hover:bg-[#F1EDE4] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm leading-relaxed text-[#1B1917]">
                <li className="flex items-start gap-3">
                  <span className="font-serif text-base font-semibold text-[#7C5826] tabular-nums shrink-0">
                    01.
                  </span>
                  <span>
                    Ouvrez ce lien dans <strong>Safari</strong> sur votre iPhone ou iPad.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-serif text-base font-semibold text-[#7C5826] tabular-nums shrink-0">
                    02.
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    Touchez l’icône <strong>Partager</strong>
                    <Share className="w-4 h-4 text-[#8F0C12] inline" aria-hidden="true" />
                    en bas de l’écran.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-serif text-base font-semibold text-[#7C5826] tabular-nums shrink-0">
                    03.
                  </span>
                  <span>
                    Choisissez <strong>Sur l’écran d’accueil</strong>, puis touchez{' '}
                    <strong>Ajouter</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm leading-relaxed text-[#1B1917]">
                <li className="flex items-start gap-3">
                  <span className="font-serif text-base font-semibold text-[#7C5826] tabular-nums shrink-0">
                    01.
                  </span>
                  <span>
                    Ouvrez le lien public d’AZIZAGBASSA dans <strong>Chrome</strong> (Android) ou{' '}
                    <strong>Safari</strong> (iPhone).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-serif text-base font-semibold text-[#7C5826] tabular-nums shrink-0">
                    02.
                  </span>
                  <span>
                    Sur Android : touchez le menu <strong>⋮</strong> en haut à droite →{' '}
                    <strong>Installer l’application</strong> ou{' '}
                    <strong>Ajouter à l’écran d’accueil</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-serif text-base font-semibold text-[#7C5826] tabular-nums shrink-0">
                    03.
                  </span>
                  <span>
                    Sur iPhone : touchez <strong>Partager</strong> →{' '}
                    <strong>Sur l’écran d’accueil</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
}
