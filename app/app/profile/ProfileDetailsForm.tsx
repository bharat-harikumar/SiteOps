'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/Button';
import { Field, TextInput } from '@/components/ui/Field';
import { Card } from '@/components/ui/Surface';
import { ErrorNotice, SectionHeading } from '@/components/ui/page-primitives';

import { profilePayload } from './profilePayload';

type Profile = {
  phone: string | null;
  assignedRegion: string | null;
  designation: string | null;
  fullName: string | null;
} | null;

export function ProfileDetailsForm({
  profile,
  onSave,
}: {
  profile: Profile;
  /** Returns false when the save failed. */
  onSave: (payload: Record<string, string>) => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const fields = [
    { name: 'fullName', label: 'Full name', value: profile?.fullName ?? '', autoComplete: 'name', maxLength: 120 },
    { name: 'phone', label: 'Phone', value: profile?.phone ?? '', autoComplete: 'tel', type: 'tel' },
    { name: 'assignedRegion', label: 'Assigned region', value: profile?.assignedRegion ?? '' },
    { name: 'designation', label: 'Designation', value: profile?.designation ?? '' },
  ];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = profilePayload(new FormData(event.currentTarget));
    setSaving(true);
    setFailed(false);
    const saved = await onSave(payload);
    setSaving(false);
    setFailed(!saved);
  }

  return (
    <Card>
      {/* Re-keyed by the stored values, so a saved form shows what is really stored. */}
      <form key={fields.map((field) => field.value).join('\n')} onSubmit={submit} className="grid gap-card">
        <SectionHeading>Your details</SectionHeading>
        {fields.map(({ name, label, value, ...input }) => (
          <Field key={name} id={name} label={label}>
            <TextInput id={name} name={name} defaultValue={value} {...input} />
          </Field>
        ))}
        {failed && <ErrorNotice message="Not saved. Your changes are still here." />}
        <Button type="submit" loading={saving}>
          Save changes
        </Button>
      </form>
    </Card>
  );
}
