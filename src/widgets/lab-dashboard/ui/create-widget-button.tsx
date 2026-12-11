'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';

import { useAuthStore } from '@/entities/user';
import { useComposerSelection } from '@/features/compose-backtest';
import {
  CreateCustomWidgetModal,
  usePlaceCustomWidget,
} from '@/features/customize-lab';
import { useLabStore } from '@/features/lab-state';
import { Button, Tooltip } from '@/shared/ui';

export function CreateWidgetButton() {
  const [open, setOpen] = useState(false);
  const place = usePlaceCustomWidget();
  const user = useAuthStore((state) => state.user?.id);
  const selection = useComposerSelection(String(user ?? 'anonymous'));
  const toast = useLabStore((state) => state.showToast);
  return (
    <>
      <Tooltip content="Créer un widget">
        {(trigger) => (
          <Button
            {...trigger}
            leadingIcon={<Plus size={15} />}
            className="max-sm:w-[34px] max-sm:px-0"
            onClick={() => setOpen(true)}
          >
            <span className="max-sm:sr-only">Créer un widget</span>
          </Button>
        )}
      </Tooltip>
      {open && (
        <CreateCustomWidgetModal
          onClose={() => setOpen(false)}
          onPlace={async (widget) => {
            await place(widget);
            toast('Widget ajouté au dashboard', 'success');
          }}
          datasetId={selection.datasetId}
        />
      )}
    </>
  );
}
