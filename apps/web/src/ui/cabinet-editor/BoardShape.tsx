// Tvar vybraného dílce v editoru skříně (atyp A3b, přepínač a3b): obrys (obdélník / tvar dle výkresu),
// Upravit obrys… otevře okno Editoru 2D, Obdélník obrys zruší; profil hrany po přímých hranách z knihovny
// profilů (Knihovna 2D › Profily, šablona Hrana R3). Každá změna = příkaz z registru.
import { boardOutlineEdges, PROFILE_TEMPLATES, type Board, type Cabinet } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { editBoardOutline, profileFromPick, TEMPLATE_KEY } from '../../session/board-shape.ts';
import type { Session } from '../../session/session.ts';
import { Pick } from '../stair/StairFields.tsx';

const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Profily projektu a šablony, které projekt ještě nemá (prefix klíče = šablona). */
export function profileItems(s: Session, templates: readonly string[]): [string, string][] {
  const own = Object.values(s.model.profiles).map((p) => [p.id, p.name] as [string, string]);
  const used = new Set(Object.values(s.model.profiles).map((p) => p.source?.itemId));
  const add = PROFILE_TEMPLATES.filter((t) => templates.includes(t.key) && !used.has(t.key)).map(
    (t) => [`${TEMPLATE_KEY}${t.key}`, `${t.name} (šablona)`] as [string, string],
  );
  return [...own, ...add];
}

function setEdge(s: Session, c: Cabinet, b: Board, edge: number, key: string) {
  const profileId = key ? profileFromPick(s, key) : null;
  if (key && !profileId) return;
  s.run('cabinet.setEdgeProfile', { cabinetId: c.id, boardId: b.id, edge, profileId });
}

export function BoardShape({ s, c, b }: { s: Session; c: Cabinet; b: Board }) {
  if (!flag('a3b')) return null;
  const items: [string, string][] = [['', 'rovná'], ...profileItems(s, ['hrana-r3'])];
  return (
    <div data-testid="board-shape">
      <h4>Tvar dílce</h4>
      <p data-testid="board-outline-kind">
        Obrys: {b.outline ? 'tvar dle výkresu' : 'obdélník'} ({mm(b.length)} × {mm(b.width)})
      </p>
      <button data-testid="board-outline-edit" onClick={() => editBoardOutline(s, c.id, b.id)}>
        Upravit obrys…
      </button>
      {b.outline && (
        <button
          data-testid="board-outline-reset"
          onClick={() => s.run('cabinet.setBoardOutline', { cabinetId: c.id, boardId: b.id, contour: null })}
        >
          Obdélník
        </button>
      )}
      <h4>Profil hrany</h4>
      {boardOutlineEdges(b)
        .filter((e) => !e.bulge)
        .map((e) => (
          <Pick
            key={e.index}
            label={`${e.name} ${mm(e.length)}`}
            testid={`edge-profile-${e.index}`}
            value={b.edgeProfiles?.[String(e.index)] ?? ''}
            items={items}
            on={(v) => setEdge(s, c, b, e.index, v)}
          />
        ))}
    </div>
  );
}
