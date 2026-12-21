// Pracovní deska v info boxu: v projektu odkaz do editoru sestavy (S3), pole desky jsou v menu desky editoru.
import type { Worktop } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { WorktopEditLink } from './WorktopEditLink.tsx';

export function SelectedWorktopsInfo({ s, worktops }: { s: Session; worktops: readonly Worktop[] }) {
  return (
    <>
      {worktops.map((w) => (
        <WorktopEditLink key={w.id} s={s} w={w} />
      ))}
    </>
  );
}
