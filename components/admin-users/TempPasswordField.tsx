'use client';

import { Copy, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Field, TextInput } from '@/components/ui/Field';
import { PASSWORD_MAX, PASSWORD_MIN } from '@/lib/auth/passwordPolicy';

import { generateTempPassword } from './tempPassword';

export async function copyToClipboard(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success('Copied');
  } catch {
    toast.error('Could not copy. Select it and copy it yourself.');
  }
}

export function TempPasswordField({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
}) {
  const [visible, setVisible] = useState(true);

  return (
    <div className="grid gap-2">
      <Field id={id} label={label} hint={`At least ${PASSWORD_MIN} characters.`} error={error}>
        <TextInput
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          minLength={PASSWORD_MIN}
          maxLength={PASSWORD_MAX}
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="raised"
          size="sm"
          icon={visible ? EyeOff : Eye}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? 'Hide' : 'Show'}
        </Button>
        <Button variant="raised" size="sm" icon={RefreshCw} onClick={() => onChange(generateTempPassword())} aria-label="New password">
          New
        </Button>
        <Button variant="raised" size="sm" icon={Copy} disabled={!value} onClick={() => void copyToClipboard(value)} aria-label="Copy password">
          Copy
        </Button>
      </div>
    </div>
  );
}

// Shown once after a create or reset: the admin shares this by hand.
export function SharePassword({ email, password }: { email: string; password: string }) {
  return (
    <div className="grid gap-3">
      <p className="text-sm text-ink-muted [overflow-wrap:anywhere]">
        Share this temporary password with <span className="font-semibold text-ink">{email}</span>:
      </p>
      <code className="sunken block select-all break-all rounded-field px-4 py-3 font-mono text-lg">{password}</code>
      <div>
        <Button variant="raised" size="sm" icon={Copy} onClick={() => void copyToClipboard(password)} aria-label="Copy password">
          Copy
        </Button>
      </div>
      <p className="text-sm text-ink-muted">
        It won&apos;t be shown again. They&apos;ll be asked to choose their own password when they sign in.
      </p>
    </div>
  );
}
