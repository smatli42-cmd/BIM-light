// Příkaz: otočit / zrcadlit výběr všech druhů prvků (pravidla-interakce: Příkazy nad výběrem; Skupiny
// prvků 4): na místě (id zůstanou, napojené stěny se natáhnou) nebo kopií. Celé vybrané skupiny: na místě se
// změní umístění instance (propojené stojí), kopie = nová instance Propojená / Samostatná (groups).
import { placeGroups } from '../../group/in-place.ts';
import { regroupCopies, wholeGroups, type GroupCopyMode } from '../../group/regroup.ts';
import { copySelectionBy, transformSelection } from '../../transform/shape-registry.ts';
import type { SelectionIds } from '../../transform/types.ts';
import { similarity } from '../group/transform.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { scaleShape } from '../../drafting/ops/reshape.ts';
import { bySimilarity, draftOnly, mapDrafts, type ShapeMap } from './draft-only.ts';
import { dropAboveRoof } from '../cabinet/drop-hidden.ts';
import { GROUPS_SCHEMA, pickSelection, SELECTION_HELP, SELECTION_PROPS } from './move-copy.ts';

type Params = SelectionIds & {
  rotate?: { center: { x: number; y: number }; angleDeg: number };
  mirror?: { a: { x: number; y: number }; b: { x: number; y: number } };
  scale?: ScaleParam;
  copy?: boolean;
  groups?: GroupCopyMode;
};

type Pt = { x: number; y: number };
interface ScaleParam {
  center: Pt;
  factor?: number;
  reference?: { a: Pt; b: Pt; length: number };
}

/** Poměr měřítka: zadaný, nebo z reference (nová délka / délka a–b; AutoCAD SCALE › Reference). */
function scaleFactor(s: ScaleParam): number {
  if (s.reference) {
    const old = Math.hypot(s.reference.b.x - s.reference.a.x, s.reference.b.y - s.reference.a.y);
    if (old < 1e-6) fail('invalid', 'Referenční délka je nulová');
    return s.reference.length / old;
  }
  return s.factor ?? fail('invalid-params', 'scale: zadej factor nebo reference');
}

/** Funkce tvaru kresby z parametrů (měřítko, nebo otočení / zrcadlení). */
function draftMap(p: Params): ShapeMap {
  if (!p.scale) return bySimilarity(similarity(p));
  const k = scaleFactor(p.scale);
  const c = p.scale.center;
  return (s) => scaleShape(s, c, k);
}

export const selectionTransform = defineCommand<Params>({
  name: 'selection.transform',
  label: 'Otočit / zrcadlit výběr',
  description:
    'Otočí (rotate: center {x, y} mm, angleDeg ° proti směru hodin) nebo zrcadlí (mirror: osa a–b) vybrané ' +
    'prvky všech druhů. copy = kopie (jinak na místě, id zůstanou). Stěna: zrcadlení obrátí stranu ' +
    'tloušťky, otvory jdou se stěnou; trám: zrcadlení obrátí boční zarovnání; kóta jde s kótovanými prvky; ' +
    'řez se jen otáčí na místě. scale: center + factor (nebo reference {a, b, length} = nová délka úsečky a–b) ' +
    'změní velikost 2D kresby (i výšku textu); jen pro výběr z 2D kresby (stěny wall.scale). Výběr jen ' +
    'z 2D kresby se otáčí a zrcadlí v souřadnicích vlastníka (řez u, z; papír výkresu a razítka). Celé vybrané skupiny: na místě se změní jejich umístění, kopie = nová ' +
    'instance (groups linked / independent). Vrací id kopií. ' +
    SELECTION_HELP,
  group: 'Úpravy',
  icon: 'rotate',
  params: S.object(
    {
      ...SELECTION_PROPS,
      rotate: S.object({ center: S.point, angleDeg: S.number('stupně') }, ['center', 'angleDeg']),
      mirror: S.object({ a: S.point, b: S.point }, ['a', 'b']),
      scale: S.object(
        {
          center: S.point,
          factor: { type: 'number', description: 'poměr (> 0)' },
          reference: S.object({ a: S.point, b: S.point, length: S.number('nová délka a–b (mm)') }, [
            'a',
            'b',
            'length',
          ]),
        },
        ['center'],
      ),
      copy: { type: 'boolean' },
      groups: GROUPS_SCHEMA,
    },
    [],
  ),
  run(model, p, ctx) {
    const sel = pickSelection(p);
    const drafts = draftOnly(sel);
    if (p.scale && !drafts) fail('invalid', 'Měřítko výběru jde jen u 2D kresby (stěny: wall.scale)');
    if (drafts) return mapDrafts(model, drafts, [draftMap(p)], !!p.copy, ctx);
    const t = similarity(p);
    const ids = Object.values(sel).flatMap((x) => [...(x ?? [])]);
    if (!p.copy) {
      const whole = wholeGroups(model, new Set(ids)).map((g) => g.id);
      return { model: placeGroups(transformSelection(model, sel, t, ctx), whole, t) };
    }
    const r = dropAboveRoof(model, copySelectionBy(model, sel, [t], ctx), ctx);
    const m = regroupCopies(model, r.model, ids, [t], r.maps, p.groups ?? 'linked', ctx);
    return { model: m, created: r.created, notes: r.notes };
  },
});
