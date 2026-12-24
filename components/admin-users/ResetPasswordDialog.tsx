'use client';

import { useState, type FormEvent } from 'react';
import { TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { ErrorNotice } from '@/components/ui/page-primitives';
import { isPasswordLongEnough } from '@/lib/auth/passwordPolicy';
import { requestJson } from '@/lib/http/client';
import { friendlyErrorMessage } from '@/lib/ui/toastMessages';

import type { AdminUser } from './adminUsersView';
import { SharePassword, TempPasswordField } from './TempPasswordField';
import { generateTempPassword } from './tempPassword';

// Mounted only while a user is selected, so each open starts with a fresh
// generated password and nothing survives a close.
export function ResetPasswordDialog({
  user,
  onClose,
  onReset,
}: {
  user: AdminUser;
  onClose: () => void;
  onReset: (userId: string) => void;
}) {
  const [password, setPassword] = useState(generateTempPassword);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const label = user.email ?? 'this person';

  function close() {
    if (!saving) onClose();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await requestJson<{ userId: string; mustChangePassword: boolean }>(
      `/api/admin/users/${user.userId}/reset-password`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tempPassword: password }),
      },
    );
    setSaving(false);
    if (!res.ok) {
      setError(friendlyErrorMessage(res.code, res.message));
      return;
    }
    setDone(true);
    onReset(user.userId);
  }

  return (
    <Sheet
      open
      onClose={close}
      title={done ? 'Password reset' : 'Reset password'}
      description={label}
      footer={
        done ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="raised" onClick={close} disabled={saving}>
              Cancel
            </Button>
            {/* Initial focus on the action, not the prefilled field, so opening
                the sheet on a phone doesn't pop the keyboard over it. */}
            <Button type="submit" form="reset-password-form" autoFocus loading={saving} disabled={!isPasswordLongEnough(password)}>
              Reset password
            </Button>
          </>
        )
      }
    >
      {done ? (
        <SharePassword email={label} password={password} />
      ) : (
        <form id="reset-password-form" onSubmit={handleSubmit} className="grid gap-card" aria-describedby="reset-password-warning">
          <TempPasswordField id="reset-temp-password" label="New temporary password" value={password} onChange={setPassword} />
          <p id="reset-password-warning" className="flex items-start gap-2.5 rounded-row bg-warning-soft px-4 py-3 text-sm text-warning">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={1.7} aria-hidden />
            This signs them out on every device. They must set their own password the next time they sign in.
          </p>
          {error ? <ErrorNotice message={error} /> : null}
        </form>
      )}
    </Sheet>
  );
}
