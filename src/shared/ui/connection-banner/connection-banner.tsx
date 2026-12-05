'use client';

import { Wifi, WifiOff } from 'lucide-react';

import { cn } from '@/shared/lib/class-names';
import { useConnectionState } from '@/shared/lib/network';

interface ConnectionBannerProps {
  /** Positions the pill (the page decides where it floats). */
  readonly className?: string | undefined;
}

/**
 * Tells the user when the network drops, and when it comes back. Queries
 * pause while offline and refetch on reconnection (TanStack Query's
 * online manager), so the banner only has to say so.
 */
export function ConnectionBanner({ className }: ConnectionBannerProps) {
  const connection = useConnectionState();
  const offline = connection === 'offline';

  return (
    // Always mounted: a live region must exist before its text changes.
    <div
      role="status"
      aria-live="polite"
      className={cn('pointer-events-none', className)}
    >
      {connection === 'online' ? null : (
        <p
          className={cn(
            'pointer-events-auto m-0 flex items-center gap-2 rounded-full border px-4 py-2 text-[12.5px] font-medium shadow-pop backdrop-blur-[10px] motion-safe:animate-[qs-banner-in_180ms_ease-out]',
            offline
              ? 'border-warn/50 bg-raised text-fg'
              : 'border-gain/50 bg-raised text-fg'
          )}
        >
          {offline ? (
            <>
              <WifiOff aria-hidden="true" size={15} className="text-warn" />
              Hors ligne : les données ne se mettent plus à jour. Reconnexion
              automatique dès le retour du réseau.
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-warn motion-safe:animate-pulse"
              />
            </>
          ) : (
            <>
              <Wifi aria-hidden="true" size={15} className="text-gain" />
              Connexion rétablie : les données se remettent à jour.
            </>
          )}
        </p>
      )}
    </div>
  );
}
