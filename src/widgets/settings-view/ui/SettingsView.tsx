'use client';

import { KeyRound, LogOut, Palette, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useId } from 'react';

import { useAuthStore, useUserStore } from '@/entities/user';
import { useLabStore } from '@/features/lab-state';
import { RunnerKeysManager } from '@/features/manage-api-keys';
import { apiClient } from '@/shared/api';
import { useHydratedStore } from '@/shared/lib/store';
import { useAppearance } from '@/shared/theme';
import { Button, IconTile, SegmentedControl } from '@/shared/ui';

interface PanelProps {
  readonly title: string;
  readonly description: string;
  readonly icon: ReactNode;
  readonly actions?: ReactNode | undefined;
  readonly tourTarget?: 'settings-appearance' | undefined;
  readonly children: ReactNode;
}

function Panel({
  title,
  description,
  icon,
  actions,
  tourTarget,
  children,
}: PanelProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      data-lab-tour-target={tourTarget}
      className="flex flex-col gap-4 rounded-2xl border border-line bg-[var(--card-hl),var(--surface)] p-5 shadow-card"
    >
      <header className="flex items-start gap-3">
        <IconTile icon={icon} tone="brand" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id={headingId} className="m-0 text-[14px] font-semibold text-fg">
            {title}
          </h2>
          <p className="m-0 text-[12.5px] text-fg-3">{description}</p>
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

function Row({
  label,
  helper,
  children,
}: {
  readonly label: string;
  readonly helper: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line-2)] pt-3.5">
      <div className="flex flex-col gap-px">
        <span className="text-[12.5px] font-medium text-fg">{label}</span>
        <span className="text-[11.5px] text-fg-3">{helper}</span>
      </div>
      {children}
    </div>
  );
}

/** Réglages: appearance, colour-blind mode, runner API keys and account. */
export function SettingsView() {
  const router = useRouter();
  const showToast = useLabStore((state) => state.showToast);
  const appearance = useAppearance();
  // The store is the live source; the provider value seeds the first render.
  const theme = useHydratedStore(
    useUserStore,
    (state) => state.theme,
    appearance.theme
  );
  const colorblindMode = useHydratedStore(
    useUserStore,
    (state) => state.colorblindMode,
    appearance.colorblindMode
  );
  const setTheme = useUserStore((state) => state.setTheme);
  const setColorblindMode = useUserStore((state) => state.setColorblindMode);
  const user = useAuthStore((state) => state.user);

  const logout = async () => {
    try {
      await apiClient.logout();
    } catch {
      // The local session is cleared even when the gateway is unreachable.
    } finally {
      useAuthStore.getState().clearAuth();
      router.push('/login');
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-col gap-4 px-[22px] py-5">
      <Panel
        title="Apparence"
        tourTarget="settings-appearance"
        description="Thème et couleurs des gains et des pertes."
        icon={<Palette />}
      >
        <Row label="Thème" helper="Sombre ou clair, appliqué à tout le Lab.">
          <SegmentedControl
            label="Thème"
            options={[
              { value: 'dark', label: 'Sombre' },
              { value: 'light', label: 'Clair' },
            ]}
            value={theme}
            onValueChange={setTheme}
          />
        </Row>
        <Row
          label="Mode daltonien"
          helper="Gains en bleu et pertes en orange au lieu de vert et rouge."
        >
          <SegmentedControl
            label="Couleurs des gains et pertes"
            options={[
              { value: 'none', label: 'Vert / rouge' },
              { value: 'orange-blue', label: 'Bleu / orange' },
            ]}
            value={colorblindMode}
            onValueChange={setColorblindMode}
          />
        </Row>
      </Panel>

      <Panel
        title="Clés API du runner"
        description="Pour connecter un runner local ou un script à QSlate. Chaque clé a ses propres permissions et peut être révoquée seule."
        icon={<KeyRound />}
      >
        <RunnerKeysManager
          onNotice={showToast}
          createButtonTourTarget="settings-keys"
        />
      </Panel>

      <Panel
        title="Compte"
        description="Ton identité sur QSlate."
        icon={<UserRound />}
      >
        <Row label={user?.username ?? 'Utilisateur'} helper={user?.email ?? ''}>
          <Button
            variant="secondary"
            leadingIcon={<LogOut size={14} />}
            onClick={() => void logout()}
          >
            Se déconnecter
          </Button>
        </Row>
      </Panel>
    </div>
  );
}
