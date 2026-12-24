'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState } from '@/components/ui/page-primitives';
import { ROLES } from '@/lib/auth/roles';

import type { AdminUser, UserFilter } from './adminUsersView';
import { UserRow, type UserRowProps } from './UserRow';

const FILTERS: { value: UserFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: ROLES.ADMIN, label: 'Admin' },
  { value: ROLES.SUPERVISOR, label: 'Supervisor' },
  { value: 'pending', label: 'Pending' },
];

const FIRST_PAGE = 6;

export function UsersList({
  users,
  currentUserId,
  savingId,
  query,
  onQueryChange,
  filter,
  onFilterChange,
  onRoleChange,
  onResetPassword,
}: Pick<UserRowProps, 'onRoleChange' | 'onResetPassword'> & {
  users: AdminUser[];
  currentUserId: string;
  savingId: string | null;
  query: string;
  onQueryChange: (value: string) => void;
  filter: UserFilter;
  onFilterChange: (value: UserFilter) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? users : users.slice(0, FIRST_PAGE);
  const filtered = query.trim() !== '' || filter !== 'all';

  return (
    <>
      <SearchInput label="Search accounts" placeholder="Search email or designation" value={query} onChange={onQueryChange} />
      <Segmented<UserFilter> label="Filter accounts" value={filter} onChange={onFilterChange} options={FILTERS} />

      {users.length === 0 ? (
        <div role="status">
          <EmptyState
            title={filtered ? 'No accounts match' : 'No accounts yet'}
            action={
              filtered ? (
                <Button
                  variant="raised"
                  size="sm"
                  onClick={() => {
                    onQueryChange('');
                    onFilterChange('all');
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <ul className="grid gap-row">
          {shown.map((user) => (
            <li key={user.userId}>
              <UserRow
                user={user}
                isSelf={user.userId === currentUserId}
                saving={savingId === user.userId}
                onRoleChange={onRoleChange}
                onResetPassword={onResetPassword}
              />
            </li>
          ))}
        </ul>
      )}

      {shown.length < users.length && (
        <div className="text-center">
          <Button variant="link" size="sm" onClick={() => setShowAll(true)}>
            Show all {users.length}
          </Button>
        </div>
      )}
    </>
  );
}
