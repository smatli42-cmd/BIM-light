// Pracovní deska v info boxu: v projektu odkaz do editoru sestavy (S3), pole desky jsou v menu desky editoru.
import type { Worktop } from '@bim-light/core';
import { Fragment } from 'preact';
import type { Session } from '../../session/session.ts';
import { HostedItems } from '../item/HostedItems.tsx';
import { WorktopEditLink } from './WorktopEditLink.tsx';

export function SelectedWorktopsInfo({ s, worktops }: { s: Session; worktops: readonly Worktop[] }) {
  return (
    <>
      {worktops.map((w) => (
        <Fragment key={w.id}>
          <HostedItems s={s} hosts={[w.id]} />
          <WorktopEditLink s={s} w={w} />
        </Fragment>
      ))}
    </>
  );
}
