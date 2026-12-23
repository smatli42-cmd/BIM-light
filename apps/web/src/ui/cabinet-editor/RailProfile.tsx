// Profil pevné šatní tyče (ED5, akceptační list 7; převzato z A3a, přepínač ed5): výběr profilu z knihovny
// projektu (výchozí ovál 30 × 15) a Upravit…, které otevře profil v okně Editoru 2D. Výchozí ovál se při
// Upravit… nejdřív stane profilem projektu ze šablony (tyč ho dostane). Změna tyče = příkaz cabinet.setRails.
import type { Cabinet, CabinetRail } from '@bim-light/core';
import { editProfile } from '../../session/profile.ts';
import type { Session } from '../../session/session.ts';
import { Pick } from '../stair/StairFields.tsx';
import { railsWith } from './rail-drag.ts';

const OVAL = '';

function setProfile(s: Session, c: Cabinet, r: CabinetRail, id: string | null) {
  const x = railsWith(s, c.id, r.id, r.z);
  const rails = x.rails.map((t) => (t.id === r.railId ? { ...t, profileId: id } : t));
  return s.run('cabinet.setRails', { ...x, rails }).ok;
}

function edit(s: Session, c: Cabinet, r: CabinetRail) {
  if (r.profile) return editProfile(s, r.profile.id);
  const mark = s.editor.mark();
  const made = s.run('profile.create', { template: 'oval-30x15', name: 'Tyč ovál 30 × 15' });
  const id = made.ok ? made.created[0] : undefined;
  if (!id || !setProfile(s, c, r, id)) return;
  editProfile(s, id);
  s.editor.squash(mark, 'Upravit profil tyče');
  s.changed();
}

export function RailProfile({ s, c, r }: { s: Session; c: Cabinet; r: CabinetRail }) {
  const items = [
    [OVAL, 'ovál 30 × 15 (výchozí)'] as const,
    ...Object.values(s.model.profiles).map((p) => [p.id, p.name] as const),
  ];
  return (
    <>
      <Pick
        label="Profil"
        testid="rail-profile"
        value={r.profile?.id ?? OVAL}
        items={items}
        on={(id) => setProfile(s, c, r, id === OVAL ? null : id)}
      />
      <button data-testid="rail-profile-edit" onClick={() => edit(s, c, r)}>
        Upravit profil…
      </button>
    </>
  );
}
