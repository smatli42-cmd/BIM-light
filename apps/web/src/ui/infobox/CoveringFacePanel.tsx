// Panel výběru okna výkresu obkladu › Stěna: vybraný líc stěny – vlastní zóny (přepis zón místnosti).
// Přesunuto z info boxu místnosti (návrh ovládání výkresu obkladu VO2); příkaz covering.setZones.
import { NO_ZONES, roomFaces, type Room } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { ZoneEditor } from './CoveringZones.tsx';

const dec = (v: number, d: number) => v.toFixed(d).replace('.', ',');
const SIDE: Record<string, string> = {
  ref: 'líc',
  opp: 'protější líc',
  start: 'čelo (začátek)',
  end: 'čelo (konec)',
};

/** Vybraný líc stěny: vlastní zóny (přepis), nebo zóny místnosti. */
export function FacePanel({ s, r }: { s: Session; r: Room }) {
  const f = s.selection.face;
  if (!f || f.roomId !== r.id) {
    return <p class="muted">Jednu stěnu nastavíte jinak: klikněte uvnitř místnosti kousek od jejího líce.</p>;
  }
  const len = roomFaces(s.model, r).find((x) => x.wallId === f.wallId && x.side === f.side)?.length ?? 0;
  const own = r.coverings?.wallOverrides?.[`${f.wallId}:${f.side}`];
  const params = { roomId: r.id, wallId: f.wallId, side: f.side };
  return (
    <div class="ib-face" data-testid="covering-face">
      <div class="ib-row">
        <strong>Vybraná stěna</strong>
        <span class="muted">
          {SIDE[f.side]}, {dec(len / 1000, 2)} m
        </span>
      </div>
      <label class="check">
        <input
          type="checkbox"
          data-testid="covering-face-own"
          checked={!!own}
          onChange={(e) =>
            s.run('covering.setZones', {
              ...params,
              zones: e.currentTarget.checked ? (r.coverings?.wallZones ?? NO_ZONES) : null,
            })
          }
        />
        Vlastní zóny této stěny
      </label>
      {own && (
        <ZoneEditor
          s={s}
          zones={own}
          testid="covering-face-zones"
          onSet={(zones) => s.run('covering.setZones', { ...params, zones })}
        />
      )}
    </div>
  );
}
