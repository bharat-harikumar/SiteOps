import { UserPlus } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Tile } from '@/components/ui/Surface';

import type { userStats } from './adminUsersView';

export function UsersSummary({
  stats,
  onNewAccount,
}: {
  stats: ReturnType<typeof userStats>;
  onNewAccount: () => void;
}) {
  const figures = [
    [stats.admins, stats.admins === 1 ? 'Admin' : 'Admins'],
    [stats.supervisors, stats.supervisors === 1 ? 'Supervisor' : 'Supervisors'],
    [stats.pending, 'Pending setup'],
  ] as const;
  return (
    <>
      <Tile>
        <dl className="grid grid-cols-3 divide-x divide-on-tile/20 text-center">
          {figures.map(([value, label]) => (
            <div key={label} className="flex min-w-0 flex-col-reverse items-center gap-2 px-1">
              <dt className="text-sm">{label}</dt>
              <dd className="num text-[2.125rem] font-medium leading-none">{value}</dd>
            </div>
          ))}
        </dl>
      </Tile>
      <Button icon={UserPlus} onClick={onNewAccount} className="w-full">
        New account
      </Button>
    </>
  );
}
