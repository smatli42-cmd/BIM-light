// Profil pevné šatní tyče (atyp A3a, navrh-atyp-nabytek-2 kap. 5 A3 příklad 6, Rozhodl Code 15; přepínač
// atyp-a3a): výběr profilu z knihovny projektu (výchozí ovál 30 × 15) a tlačítko Profily…, které otevře editor
// profilu. Změna = jeden příkaz cabinet.setRails.
import type { Cabinet, CabinetRail } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openProfileEditor } from '../profile/profile-editor-state.ts';
import { Pick } from '../stair/StairFields.tsx';
import { railsWith } from './rail-drag.ts';

const OVAL = '';

export function RailProfile({ s, c, r }: { s: Session; c: Cabinet; r: CabinetRail }) {
  const items = [
    [OVAL, 'ovál 30 × 15 (výchozí)'] as const,
    ...Object.values(s.model.profiles).map((p) => [p.id, p.name] as const),
  ];
  const set = (id: string) => {
    const x = railsWith(s, c.id, r.id, r.z);
    const rails = x.rails.map((t) => (t.id === r.railId ? { ...t, profileId: id === OVAL ? null : id } : t));
    s.run('cabinet.setRails', { ...x, rails });
  };
  return (
    <>
      <Pick label="Profil" testid="rail-profile" value={r.profile?.id ?? OVAL} items={items} on={set} />
      <button data-testid="rail-profile-edit" onClick={() => openProfileEditor(s, r.profile?.id ?? null)}>
        Profily…
      </button>
    </>
  );
}
