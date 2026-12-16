// Profilové dílce skříně v editoru (atyp A3b, přepínač a3b): seznam lišt z profilu (název, profil, úseky)
// se Smazat a + Lišta kolem skříně po zvolených stranách (levý bok, čelo, pravý bok) s profilem z knihovny
// (šablona Sokl tvarovaný). Dráhu bodů zadá AI příkazem cabinet.addProfilePart › path.
import { PART_SIDES, type Cabinet, type PartSide } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { profileFromPick, TEMPLATE_KEY } from '../../session/board-shape.ts';
import type { Session } from '../../session/session.ts';
import { Pick } from '../stair/StairFields.tsx';
import { profileItems } from './BoardShape.tsx';

const SIDE_NAMES: Record<PartSide, string> = { left: 'levý bok', front: 'čelo', right: 'pravý bok' };

function Add({ s, c }: { s: Session; c: Cabinet }) {
  const items = profileItems(s, ['sokl-tvarovany']);
  const [key, setKey] = useState(
    items.find(([, n]) => n.startsWith('Sokl'))?.[0] ?? `${TEMPLATE_KEY}sokl-tvarovany`,
  );
  const [sides, setSides] = useState<PartSide[]>([...PART_SIDES]);
  const toggle = (x: PartSide) => setSides(sides.includes(x) ? sides.filter((y) => y !== x) : [...sides, x]);
  const add = () => {
    const profileId = profileFromPick(s, key);
    if (profileId) s.run('cabinet.addProfilePart', { cabinetId: c.id, profileId, sides, name: 'sokl' });
  };
  return (
    <div data-testid="profile-part-new">
      <Pick label="Profil" testid="profile-part-profile" value={key} items={items} on={setKey} />
      <div class="profile-part-sides">
        {PART_SIDES.map((x) => (
          <label key={x}>
            <input
              type="checkbox"
              data-testid={`profile-part-side-${x}`}
              checked={sides.includes(x)}
              onChange={() => toggle(x)}
            />{' '}
            {SIDE_NAMES[x]}
          </label>
        ))}
      </div>
      <button data-testid="profile-part-add" disabled={!sides.length} onClick={add}>
        + Lišta kolem skříně
      </button>
    </div>
  );
}

export function ProfileParts({ s, c }: { s: Session; c: Cabinet }) {
  if (!flag('a3b')) return null;
  const parts = c.profileParts ?? [];
  return (
    <div data-testid="profile-parts">
      <h4>Profilové dílce</h4>
      <ul class="plain-list">
        {parts.map((p) => (
          <li key={p.id} data-testid={`profile-part-${p.id}`}>
            {p.name} · {s.model.profiles[p.profileId]?.name ?? '?'} · úseků {p.path.length - 1}{' '}
            <button
              data-testid={`profile-part-delete-${p.id}`}
              onClick={() => s.run('cabinet.deleteProfilePart', { cabinetId: c.id, partId: p.id })}
            >
              Smazat
            </button>
          </li>
        ))}
      </ul>
      <Add s={s} c={c} />
    </div>
  );
}
