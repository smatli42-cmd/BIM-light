// Profily podnože stolu s průřezem: výběr z projektu a knihovny (stránka „Jiný…“ i Nastavit nohu a lub); vybraný jde
// upravit v Editoru 2D.
import type { Id, Model } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { editProfile, newProfile } from '../../../session/profile.ts';
import type { Session } from '../../../session/session.ts';
import type { MenuCtx } from '../ctx.ts';
import { Act, Section } from '../parts.tsx';
import {
  profileItems,
  ProfileTiles,
  type ProfileChoice,
  type ProfileItem,
  type ProfilePick,
} from './profile-tiles.tsx';

export type { ProfileChoice } from './profile-tiles.tsx';

/** Profily hran, soklů a vlysů na nohu stolu nejsou. */
const NOT_LEG = /^(hrana|sokl|vlys|pulkulata)/;
const legProfiles = (m: Model) => profileItems(m, (key) => !NOT_LEG.test(key));

const Edit = ({ s, now }: { s: Session; now: Id | null | undefined }) => (
  <div class="cm-tlac">
    {now && (
      <Act testid="cm-profile-edit" run={() => editProfile(s, now)}>
        Upravit v Editoru 2D
      </Act>
    )}
    <Act testid="cm-profile-new" run={() => newProfile(s)}>
      Nakreslit nový
    </Act>
  </div>
);

/** Všechny profily projektu a šablony; vybraný jde upravit v Editoru 2D. */
export function BaseProfiles({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const now = c.table?.profileId;
  const all = legProfiles(s.model);
  const on = (p: ProfileChoice) => s.run('cabinet.setTable', { cabinetId: c.id, ...p });
  const lib = all.filter((p) => !p.own);
  return (
    <>
      <Section title="V projektu">
        <ProfileTiles list={all.filter((p) => p.own)} now={now} on={on} />
      </Section>
      {lib.length > 0 && (
        <Section title="Z knihovny">
          <ProfileTiles list={lib} now={now} on={on} />
        </Section>
      )}
      <Edit s={s} now={now} />
    </>
  );
}

/** Hranatá, kulatá a dřevěná noha: ukážou se hned, ostatní až s celou knihovnou. */
const COMMON = ['rhs-40x40', 'tube-80x3', 'hranol-60x60'];

/** Profil nohy nebo lubu: vybraný a nejčastější, Celá knihovna ukáže všechny. */
export function BarProfiles({ s, now, on }: ProfilePick & { s: Session }) {
  const [open, setOpen] = useState(false);
  const all = legProfiles(s.model);
  const rank = (p: ProfileItem) => {
    const at = COMMON.indexOf(p.own ? (s.model.profiles[p.key]?.source?.itemId ?? '') : p.key);
    return p.key === now ? 0 : at + 1 || Infinity;
  };
  const few = all.filter((p) => rank(p) < Infinity).sort((a, b) => rank(a) - rank(b));
  return (
    <Section title="Profil">
      <ProfileTiles list={open ? all : few} now={now} on={on} />
      <div class="cm-tlac">
        <Act testid="cm-profile-all" on={open} run={() => setOpen(!open)}>
          {open ? 'Jen nejčastější' : `Celá knihovna (${all.length})`}
        </Act>
      </div>
      {open && <Edit s={s} now={now} />}
    </Section>
  );
}
