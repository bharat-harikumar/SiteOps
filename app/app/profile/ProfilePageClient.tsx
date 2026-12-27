'use client';

import { KeyRound, LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { initialsFor } from '@/components/admin-users/adminUsersView';
import { useLastData } from '@/components/catalog/useLastData';
import { ApiUnavailableBanner } from '@/components/ui/ApiUnavailableBanner';
import { ListRow } from '@/components/ui/ListRow';
import { Segmented } from '@/components/ui/Segmented';
import { Card, IconTile } from '@/components/ui/Surface';
import { Toggle } from '@/components/ui/Toggle';
import { ErrorNotice, PageHeading, SectionHeading } from '@/components/ui/page-primitives';
import { getSupabaseBrowserClient } from '@/lib/auth/browserClient';
import { requestJson, type ClientResult } from '@/lib/http/client';
import { useApiResult } from '@/lib/http/useApiQuery';
import { confirmSignOut } from '@/lib/pwa/confirmSignOut';
import type { ThemePreference } from '@/lib/ui/theme';
import { toastClientError, toastSuccess } from '@/lib/ui/toast';
import { usePrivacyMode } from '@/lib/ui/usePrivacyMode';
import { useTheme } from '@/lib/ui/useTheme';

import { AccentPicker } from './AccentPicker';
import { DangerZone } from './DangerZone';
import { ProfileDetailsForm } from './ProfileDetailsForm';

type ProfileResponse = {
  // /api/users/me derives `user` from JWT claims — only id, email, role exist.
  user: {
    id: string;
    email: string;
    role: 'Admin' | 'Supervisor';
  };
  profile: {
    phone: string | null;
    assignedRegion: string | null;
    designation: string | null;
    fullName: string | null;
  } | null;
};

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Same as phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function ProfilePageClient({
  initialProfile,
}: {
  initialProfile: ProfileResponse;
}) {
  // Seeded from the server render (audit F16); SWR revalidates on mount.
  const { data: result, mutate } = useApiResult<ProfileResponse>('/api/users/me', {
    fallbackData: { ok: true, data: initialProfile, status: 200 } as ClientResult<ProfileResponse>,
  });
  // From the verified server session, so the toggle never flickers away on an SWR error.
  const isAdmin = initialProfile.user.role === 'Admin';
  const [hideAmounts, setHideAmounts] = usePrivacyMode();
  const { preference, setPreference } = useTheme();
  const router = useRouter();

  const handleSignOut = async () => {
    if (!(await confirmSignOut())) return;
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    toastSuccess('Signed out');
    router.replace('/auth/sign-in');
    router.refresh();
  };

  async function save(payload: Record<string, string>) {
    const next = await requestJson<ProfileResponse>('/api/users/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    // PATCH returns the updated profile, so it goes straight into the cache. A
    // failure is not written there, which would blank the page.
    if (!next.ok) {
      toastClientError(next);
      return false;
    }
    await mutate(next, { revalidate: false });
    toastSuccess('Profile updated');
    return true;
  }

  const { profile, user } = useLastData(result) ?? initialProfile;

  return (
    <>
      <PageHeading title="Profile" subtitle="Your account" />
      <div className="cols cols-even">
        <div>
          {result && !result.ok && result.kind === 'endpoint_unavailable' ? (
            <ApiUnavailableBanner endpoint={result.endpoint} method={result.method} />
          ) : null}
          {result && !result.ok && result.kind !== 'endpoint_unavailable' ? (
            <ErrorNotice message="Could not refresh your details." onRetry={() => void mutate()} />
          ) : null}

          <Card className="flex items-center gap-4">
            <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-accent-soft text-[1.375rem] font-semibold text-accent-text">
              {initialsFor(user.email)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-medium leading-tight [overflow-wrap:anywhere]">{user.email}</p>
              <p className="text-sm text-ink-muted [overflow-wrap:anywhere]">
                {profile?.designation ? `${profile.designation}, ${user.role}` : user.role}
              </p>
            </div>
          </Card>

          <ProfileDetailsForm profile={profile} onSave={save} />
        </div>

        <div>
          <Card className="grid gap-card">
            <SectionHeading>Appearance</SectionHeading>
            <Segmented<ThemePreference> label="Appearance" value={preference} onChange={setPreference} options={THEMES} />
            <AccentPicker />
          </Card>

          {isAdmin ? (
            <section className="raised grid gap-2 rounded-card p-card">
              <Toggle checked={hideAmounts} onChange={setHideAmounts} label="Hide amounts" />
              <p className="text-sm text-ink-muted">Shows ₹ **** in place of budgets and amounts, on this device only.</p>
            </section>
          ) : null}

          <div className="grid gap-row">
            <ListRow leading={<IconTile icon={KeyRound} />} title="Change password" subtitle="The one you sign in with" href="/auth/change-password" />
            <ListRow leading={<IconTile icon={LogOut} />} title="Sign out" subtitle="On this device" onClick={() => void handleSignOut()} />
          </div>

          {user.role === 'Admin' ? <DangerZone /> : null}
        </div>
      </div>
    </>
  );
}
