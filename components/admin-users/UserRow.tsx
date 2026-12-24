'use client';

import { KeyRound, UserCog } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Fragment } from 'react';

import { RowActionsMenu, type RowAction } from '@/components/catalog/RowActionsMenu';
import { ListRow } from '@/components/ui/ListRow';
import { StatusTag } from '@/components/ui/StatusTag';
import { ROLES, type Role } from '@/lib/auth/roles';

import { initialsFor, type AdminUser } from './adminUsersView';

export type UserRowProps = {
  user: AdminUser;
  isSelf: boolean;
  saving: boolean;
  onRoleChange: (user: AdminUser, role: Role) => void;
  onResetPassword: (user: AdminUser) => void;
};

export function UserRow({ user, isSelf, saving, onRoleChange, onResetPassword }: UserRowProps) {
  const router = useRouter();
  const label = user.email ?? 'No email';

  // Your own role is read-only here (the server's last-admin guard backs this up),
  // and you change your own password, which proves the current one.
  const actions: RowAction[] = isSelf
    ? [{ label: 'Change password', icon: KeyRound, onSelect: () => router.push('/auth/change-password') }]
    : [
        {
          label: user.role === ROLES.ADMIN ? 'Make supervisor' : 'Make admin',
          icon: UserCog,
          disabled: saving,
          onSelect: () => onRoleChange(user, user.role === ROLES.ADMIN ? ROLES.SUPERVISOR : ROLES.ADMIN),
        },
        { label: 'Reset password', icon: KeyRound, onSelect: () => onResetPassword(user) },
      ];

  return (
    <ListRow
      leading={
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent-text">
          {initialsFor(user.email)}
        </span>
      }
      title={
        <>
          {/* A long address breaks before the @, not mid-word. */}
          {label.split('@').map((part, index) => (
            <Fragment key={index}>
              {index > 0 && <wbr />}
              {index > 0 && '@'}
              {part}
            </Fragment>
          ))}
          {isSelf && <span className="ml-1.5 text-sm font-normal text-ink-muted">You</span>}
        </>
      }
      subtitle={user.designation ? `${user.designation}, ${user.role}` : user.role}
      status={
        saving ? (
          <span role="status" className="text-sm text-ink-muted">Saving…</span>
        ) : user.mustChangePassword ? (
          <StatusTag tone="pending">Pending</StatusTag>
        ) : undefined
      }
      actions={<RowActionsMenu label={`Actions for ${label}`} actions={actions} />}
    />
  );
}
