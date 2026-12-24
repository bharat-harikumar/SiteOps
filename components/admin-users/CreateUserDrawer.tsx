'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/Button';
import { Field, TextInput } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { PASSWORD_MIN, isPasswordLongEnough } from '@/lib/auth/passwordPolicy';
import { ALL_ROLES, ROLES, type Role } from '@/lib/auth/roles';
import { requestJson } from '@/lib/http/client';
import { notifyError } from '@/lib/ui/toast';

import { SharePassword, TempPasswordField } from './TempPasswordField';
import { generateTempPassword } from './tempPassword';
import { Select } from "@/components/ui/Select";

export function CreateUserDrawer({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [email, setEmail] = useState('');
  const [tempPassword, setTempPassword] = useState(generateTempPassword);
  const [role, setRole] = useState<Role>(ROLES.SUPERVISOR);
  const [designation, setDesignation] = useState('');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  function close() {
    if (creating) return;
    // The password is shown once; drop every trace of it on close.
    setEmail('');
    setTempPassword(generateTempPassword());
    setRole(ROLES.SUPERVISOR);
    setDesignation('');
    setCreated(null);
    setErrors({});
    onClose();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const found = {
      email: email.trim() ? undefined : 'Enter their email',
      password: isPasswordLongEnough(tempPassword) ? undefined : `Use at least ${PASSWORD_MIN} characters`,
    };
    setErrors(found);
    if (found.email || found.password) return;
    setCreating(true);
    const res = await requestJson<{ userId: string }>('/api/admin/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: email.trim(),
        tempPassword,
        role,
        designation: designation.trim() || undefined,
      }),
    });
    setCreating(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    setCreated({ email: email.trim(), password: tempPassword });
    onCreated();
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      placement="side"
      title={created ? 'Account created' : 'New account'}
      footer={
        created ? (
          <Button onClick={close}>Done</Button>
        ) : (
          <>
            <Button variant="raised" onClick={close} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" form="new-account-form" loading={creating}>
              Create account
            </Button>
          </>
        )
      }
    >
      {created ? (
        <SharePassword email={created.email} password={created.password} />
      ) : (
        <form id="new-account-form" noValidate onSubmit={handleSubmit} className="grid gap-card">
          <Field id="new-email" label="Email" required error={errors.email}>
            <TextInput
              id="new-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              autoComplete="off"
            />
          </Field>
          <TempPasswordField
            id="new-temp-password"
            label="Temporary password"
            value={tempPassword}
            onChange={setTempPassword}
            error={errors.password}
          />
          <Field id="new-role" label="Role" required>
            <Select
              id="new-role"
              value={role}
              onChange={(value) => setRole(value as Role)}
              options={ALL_ROLES.map((r) => ({ value: r, label: r }))}
            />
          </Field>
          <Field id="new-designation" label="Designation">
            <TextInput
              id="new-designation"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              maxLength={100}
            />
          </Field>
        </form>
      )}
    </Sheet>
  );
}
