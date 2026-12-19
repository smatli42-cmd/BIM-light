// Poloha úchytky přihrádky v editoru skříně (E4e, za přepínačem e4e; připomínka uživatele 2026-12-13 / 3):
// madlo svisle / vodorovně, výška na čele, odsazení od boční a horní / dolní hrany (cabinet.setHandle).
// Prázdné = výchozí pravidlo (dvířka svisle u hrany, výška podle polohy skříňky; zásuvka vodorovně uprostřed).
import { handleKindOf, laidSpaces, type Cabinet, type GridPath } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { OptNum, Pick } from '../stair/StairFields.tsx';

const ORIENTS = [
  ['', 'podle čela'],
  ['vertical', 'svisle'],
  ['horizontal', 'vodorovně'],
] as const;
const PLACES = [
  ['', 'podle skříňky'],
  ['top', 'nahoře'],
  ['middle', 'uprostřed'],
  ['bottom', 'dole'],
] as const;

export function HandlePlace({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  const h = laidSpaces(c).spaces.find((x) => x.path.join() === path.join())?.panel.handle;
  const kind = handleKindOf(s.model, h);
  if (!h || !kind || kind === 'push' || kind === 'edge') return null;
  const set = (k: string, v: unknown) => s.run('cabinet.setHandle', { cabinetId: c.id, path, [k]: v });
  return (
    <fieldset class="ib-sub" data-testid="handle-place">
      <legend>Poloha úchytky</legend>
      {kind === 'bar' && (
        <Pick
          label="Madlo"
          testid="handle-orient"
          value={h.orient ?? ''}
          items={ORIENTS}
          on={(v) => set('orient', v || null)}
        />
      )}
      <Pick
        label="Výška"
        testid="handle-place-at"
        value={h.place ?? ''}
        items={PLACES}
        on={(v) => set('place', v || null)}
      />
      <OptNum
        label="Od boční hrany (mm)"
        testid="handle-side"
        value={h.side ?? null}
        placeholder="40"
        on={(v) => set('side', v)}
      />
      <OptNum
        label="Od horní / dolní hrany (mm)"
        testid="handle-edge"
        value={h.edge ?? null}
        placeholder="60"
        on={(v) => set('edge', v)}
      />
    </fieldset>
  );
}
