import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-40 inline-flex items-center gap-2 px-4 py-2.5 bg-[#1B1917] text-[#FBF9F5] border border-[#7C5826] text-xs font-medium"
    >
      <WifiOff className="w-4 h-4 text-[#D6C296] shrink-0" aria-hidden="true" />
      <span>Hors ligne — affichage des données enregistrées localement.</span>
    </div>
  );
}
