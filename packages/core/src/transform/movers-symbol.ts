// Posunovač a tvarovač značek 2D (návrh Značky 2D, Z1): klíč výběru symbolIds. Značka se hýbe bodem vložení
// – v půdorysu x, y; v řezu po čáře řezu (u) a svisle (z) jako 2D kresba. Otočení a zrcadlení v půdorysu
// mění úhel a příznak zrcadlení kusu, kresba bloku zůstává (kus = odkaz na blok). Zamčený kus nejde pohnout.
import { fail } from '../commands/types.ts';
import { symbolOf } from '../commands/symbol/shared.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { SymbolInstance } from '../symbol/types.ts';
import { mapAngle, mapPt, type Shaper, type Similarity } from './similar.ts';
import type { Mover, Vec3 } from './types.ts';

const unlocked = (s: SymbolInstance): SymbolInstance =>
  s.locked ? fail('lock-violation', 'Značka je zamčená') : s;

const put = (m: Model, ss: readonly SymbolInstance[]): Model => ({
  ...m,
  symbols: { ...m.symbols, ...Object.fromEntries(ss.map((s) => [s.id, s])) },
});

function shift(m: Model, s: SymbolInstance, v: Vec3): Vec2 {
  if (s.owner.kind !== 'section') return { x: v.x, y: v.y };
  const sec = m.sections[s.owner.sectionId];
  if (!sec) return { x: 0, y: v.z };
  const f = effectiveFrame(m.sectionPresets, sec);
  return { x: v.x * f.right.x + v.y * f.right.y, y: v.z };
}

const moved = (m: Model, s: SymbolInstance, v: Vec3): SymbolInstance => {
  const d = shift(m, s, v);
  return { ...s, at: { x: s.at.x + d.x, y: s.at.y + d.y } };
};

/**
 * Kus po shodnosti: bod vložení, směr osy x kusu (vodorovně zrcadlený kus má osu obrácenou) a příznak
 * vodorovného zrcadlení; svislé zrcadlení zůstává (obraz osy x a otáčení orientace určují zbytek).
 */
export function shapedSymbol(s: SymbolInstance, t: Similarity): SymbolInstance {
  const mirrorH = s.mirrorH !== t.mirrored;
  const axis = mapAngle(t, s.angleDeg + (s.mirrorH ? 180 : 0));
  const angleDeg = (((axis - (mirrorH ? 180 : 0)) % 360) + 360) % 360;
  return { ...s, at: mapPt(t, s.at), angleDeg, mirrorH };
}

export const symbolMover: Mover = {
  key: 'symbolIds',
  label: 'Značka 2D',
  move: (model, ids, v) =>
    put(
      model,
      ids.map((id) => moved(model, unlocked(symbolOf(model, id)), v)),
    ),
  copy(model, ids, vs, ctx, maps) {
    const copies = vs.flatMap((v, i) =>
      ids.map((id) => {
        const c = { ...moved(model, symbolOf(model, id), v), id: ctx.newId(), locked: false };
        maps[i]?.set(id, c.id);
        return c;
      }),
    );
    return { model: put(model, copies), created: copies.map((s) => s.id) };
  },
  grips: (model, id) => {
    const s = symbolOf(model, id);
    return [{ x: s.at.x, y: s.at.y, z: 0 }];
  },
};

export const symbolShaper: Shaper = {
  key: 'symbolIds',
  transform: (model, ids, t) =>
    put(
      model,
      ids.map((id) => {
        const s = unlocked(symbolOf(model, id));
        return s.owner.kind === 'storey' ? shapedSymbol(s, t) : s;
      }),
    ),
  copy(model, ids, ts, ctx, maps) {
    const copies = ts.flatMap((t, i) =>
      ids.flatMap((id) => {
        const s = symbolOf(model, id);
        if (s.owner.kind !== 'storey') return [];
        const c = { ...shapedSymbol(s, t), id: ctx.newId(), locked: false };
        maps[i]?.set(id, c.id);
        return [c];
      }),
    );
    return { model: put(model, copies), created: copies.map((s) => s.id) };
  },
};
