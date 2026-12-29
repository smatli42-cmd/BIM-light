// Kontrola modelu: dvě střešní okna v téže rovině blíž u sebe, než je šířka krokve (fronta-nalezu-2 DP-19).
// Výrobci chtějí mezi okny aspoň krokev: v užší mezeře se společná krokev u otvorů přeruší a výměny nemají
// o co opřít; okna nad sebou potřebují stejné místo na výměnu (průřez krokve). Jen upozorní, nic neposouvá.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofOpeningGap } from '../roof-window/checks.ts';
import { roofRafterWidth } from '../roof-window/place.ts';
import { roofWindowType } from '../roof-window/frame.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import type { RoofOpeningPlace, SlabOpening } from '../slab-opening/types.ts';
import type { CheckIssue } from './walls.ts';

/** Nepřesnost výpočtu (mm): mezera přesně na šířku krokve je v pořádku. */
const EPS = 0.01;

type Placed = SlabOpening & { readonly roofPlace: RoofOpeningPlace };

const label = (m: Model, o: SlabOpening): string =>
  [o.fill?.tag, roofWindowType(m, o)?.name].filter(Boolean).join(' ') || 'bez označení';

export const middle = (o: SlabOpening) => {
  const n = o.outline.length || 1;
  return { x: o.outline.reduce((s, p) => s + p.x / n, 0), y: o.outline.reduce((s, p) => s + p.y / n, 0) };
};

/** Mezera pro zprávu: celé mm, jen když by se zaokrouhlením srovnala s potřebnou, na desetiny. */
const shown = (gap: number, need: number): string => {
  const v = Math.round(gap) < need ? Math.round(gap) : Math.floor(gap * 10) / 10;
  return `${v}`.replace('.', ',');
};

export function checkRoofWindows(m: Model, storeyId?: Id): CheckIssue[] {
  const list = allSlabOpenings(m).filter(
    (o): o is Placed => !!o.roofPlace && !!roofWindowType(m, o) && (!storeyId || o.storeyId === storeyId),
  );
  return list.flatMap((a, i) =>
    list.slice(i + 1).flatMap((b): CheckIssue[] => {
      const roofId = a.hostIds[0];
      if (!roofId || roofId !== b.hostIds[0] || a.roofPlace.edge !== b.roofPlace.edge) return [];
      const need = roofRafterWidth(m, roofId);
      const gap = roofOpeningGap(a.roofPlace, b.roofPlace);
      if (gap >= need - EPS) return [];
      const [p, q] = [middle(a), middle(b)];
      const names = `Střešní okna ${label(m, a)} a ${label(m, b)}`;
      const what = gap < 0 ? 'se překrývají' : `mají mezi sebou jen ${shown(gap, need)} mm`;
      return [
        {
          kind: 'roofWindowGap',
          wallIds: [a.id, b.id],
          at: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 },
          message: `${names} ${what}, potřeba je aspoň šířka krokve ${need} mm`,
        },
      ];
    }),
  );
}
