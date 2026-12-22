// Popisky oken a dveří v půdorysu (pokyn uživatele 2026-11-30; od P3 editoru popisek z typu popisky): okno –
// kolečko s označením (O01…) před vnějším lícem v ose okna a odkazová čára do okna; dveře – čára vedená středem
// otvoru přes tloušťku stěny, podél ní průchod a výška otvoru. Co v nich stojí, tvar a velikost má typ
// (label/), místo u otvoru opening-label.ts, pera a barvu funkce grafiky (základy 11, 32).
import type { Primitive } from '../drawing/primitives.ts';
import { drawLabel } from '../label/draw.ts';
import { leaderMarks } from '../label/marks.ts';
import type { OpeningSpot } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { TEXT_DEFAULTS } from '../style/text-settings.ts';
import { SYMBOL_MASK_ROLE as MASK } from '../symbol/types.ts';
import { openingLabel, type OpeningLabel } from './opening-label.ts';
import type { Ctx } from './plan-marks.ts';

const ROLE = { tag: 'popiska okna', axis: 'popiska dveří' } as const;
const ROLES: ReadonlySet<string> = new Set(Object.values(ROLE));

/** Patří primitivum k popisce okna nebo dveří? (podklad popisky má roli masky) */
export const isOpeningLabel = (p: Primitive): boolean => ROLES.has(p.source.role) || p.source.role === MASK;

const byLeader = (p: Primitive) => (p.source.role === 'odkazová čára' ? 1 : 0);

/** Primitiva patří otvoru jednou rolí (náhled typu okna popisky vynechává); odkazová čára až za texty. */
export function openingLabelPrims(
  c: Pick<Ctx, 'id' | 'thin'>,
  l: OpeningLabel,
  spot: OpeningSpot,
  scale: number,
): Primitive[] {
  const source = { elementId: c.id, role: ROLE[spot === 'door.label' ? 'axis' : 'tag'] };
  // Pero „podle stylu“ = tenké pero prvku z funkce grafiky, vlastní má typ.
  const stroke = { ...c.thin, pen: l.type.pen ?? c.thin.pen };
  const prims = drawLabel(l.type, l.layout, {
    stroke,
    source,
    text: TEXT_DEFAULTS,
    marks: leaderMarks(scale),
  });
  return [...prims]
    .sort((a, b) => byLeader(a) - byLeader(b))
    .map((p) => {
      const role = p.source.role === MASK ? MASK : source.role;
      return centered({ ...p, source: { ...source, role } });
    });
}

/** Text na střed je výchozí zarovnání, v kresbě se neuvádí. */
function centered(p: Primitive): Primitive {
  if (p.kind !== 'text' || p.align !== 'center') return p;
  const { align: _default, ...rest } = p;
  return rest;
}

/** Popiska otvoru na místě `spot` jako kresba půdorysu. */
export function drawOpeningLabel(
  model: Model,
  o: Opening,
  spot: OpeningSpot,
  c: Ctx,
  scale: number,
): Primitive[] {
  const l = openingLabel(model, o, spot, scale);
  return l ? openingLabelPrims(c, l, spot, scale) : [];
}
