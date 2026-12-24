'use client';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';

export type ConfirmTone = 'default' | 'danger';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
}

interface ConfirmRequest extends ConfirmOptions {
  id: number;
  resolve: (value: boolean) => void;
}

type Listener = (request: ConfirmRequest | null) => void;

let nextId = 0;
let listener: Listener | null = null;
let pending: ConfirmRequest | null = null;

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  resolvePending(false); // Only one can show, so an earlier question is answered "no".
  return new Promise((resolve) => {
    pending = { id: ++nextId, resolve, ...options };
    listener?.(pending);
  });
}

function resolvePending(value: boolean) {
  if (!pending) return;
  const current = pending;
  pending = null;
  listener?.(null);
  current.resolve(value);
}

const decline = () => resolvePending(false);

export function ConfirmHost() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const danger = request?.tone === 'danger';

  useEffect(() => {
    listener = setRequest;
    return () => {
      listener = null;
    };
  }, []);

  useEffect(() => {
    // A danger confirm lands on Cancel, so a stray Enter cannot delete.
    if (request) (danger ? cancelRef : confirmRef).current?.focus();
  }, [request, danger]);

  return (
    <Sheet
      open={Boolean(request)}
      onClose={decline}
      layer="confirm"
      role="alertdialog"
      title={request?.title}
      description={request?.message}
      footer={
        <>
          <Button ref={cancelRef} variant="raised" onClick={decline}>
            {request?.cancelLabel ?? 'Cancel'}
          </Button>
          <Button ref={confirmRef} variant={danger ? 'danger' : 'solid'} onClick={() => resolvePending(true)}>
            {request?.confirmLabel ?? 'Confirm'}
          </Button>
        </>
      }
    />
  );
}
