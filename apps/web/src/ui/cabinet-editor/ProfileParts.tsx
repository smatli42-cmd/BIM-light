// Profilové dílce skříně v editoru (atyp A3b, přepínač a3b): seznam lišt z profilu (název, profil, úseky)
// se Smazat a + Lišta kolem skříně po zvolených stranách (levý bok, čelo, pravý bok) s profilem z knihovny
// (šablona Sokl tvarovaný). U lišty Nakreslit dráhu… otevře dráhu v okně Editoru 2D (čáry, oblouky, křivka)
// v rovině půdorys / čelo / levý / pravý bok; AI zadá dráhu příkazem cabinet.addProfilePart › path + arcs.
import {
  PART_PLANES,
  PART_SIDES,
  PLANE_NAMES,
  type Cabinet,
  type CabinetProfilePart,
  type PartPlane,
  type PartSide,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { editProfilePath, profileParam, TEMPLATE_KEY } from '../../session/board-shape.ts';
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
    s.run('cabinet.addProfilePart', { cabinetId: c.id, ...profileParam(key), sides, name: 'sokl' });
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

const PLANE_ITEMS = PART_PLANES.map((x) => [x, PLANE_NAMES[x]] as [string, string]);

/** Řádek lišty: profil, rovina a kresba dráhy, Smazat. */
function Part({ s, c, p }: { s: Session; c: Cabinet; p: CabinetProfilePart }) {
  const [plane, setPlane] = useState<PartPlane>(p.plane ?? 'plan');
  const curved = p.arcs?.some((k) => k) ? ', po oblouku' : '';
  return (
    <li data-testid={`profile-part-${p.id}`}>
      <div>
        {p.name} · {s.model.profiles[p.profileId]?.name ?? '?'} · {PLANE_NAMES[p.plane ?? 'plan']}
        {curved}
      </div>
      <Pick
        label="Rovina dráhy"
        testid={`profile-part-plane-${p.id}`}
        value={plane}
        items={PLANE_ITEMS}
        on={(x) => setPlane(x as PartPlane)}
      />
      <button
        data-testid={`profile-part-path-${p.id}`}
        title="Otevře dráhu v okně Editoru 2D; jiná rovina začne výchozí čarou po čele / boku"
        onClick={() => editProfilePath(s, c.id, p.id, plane !== (p.plane ?? 'plan') ? plane : undefined)}
      >
        Nakreslit dráhu…
      </button>{' '}
      <button
        data-testid={`profile-part-delete-${p.id}`}
        onClick={() => s.run('cabinet.deleteProfilePart', { cabinetId: c.id, partId: p.id })}
      >
        Smazat
      </button>
    </li>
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
          // Klíč s rovinou: po Zpět nebo změně přes AI výběr roviny znovu z modelu.
          <Part key={`${p.id}:${p.plane ?? 'plan'}`} s={s} c={c} p={p} />
        ))}
      </ul>
      <Add s={s} c={c} />
    </div>
  );
}
