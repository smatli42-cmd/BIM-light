// Seznam povrchů po kategoriích, čísla povrchu a pohledy náhledu (docs/maketa-editor-typu-ostatni.md 2.9). Povrch
// z knihovny i projektu; barva a dílce jsou skutečné.
import {
  appearanceHatch,
  allAppearances,
  appearanceTree,
  appearanceUsages,
  findAppearance,
  patternPitch,
  type Appearance,
  type Id,
  type Model,
} from '@bim-light/core';
import {
  appearanceLook,
  areaPicture,
  axoPicture,
  elevationPicture,
  isGridLook,
  lookThumb,
} from '../../surface-picture/index.ts';
import type { FieldDef } from '../shell/kind.ts';
import type { TypeGroup, TypeRow, TypeView } from '../shell/types.ts';
import { lookSub } from './look-text.ts';

export const usesOf = (m: Model, id: Id) => {
  const u = appearanceUsages(m).get(id) ?? { materials: 0, types: 0, faces: 0 };
  return { ...u, total: u.materials + u.types + u.faces };
};

/** Miniatura se počítá, až když je řádek vidět (knihovna má přes sto povrchů, kategorie jsou sbalené). */
const rowOf = (m: Model, a: Appearance, count: number): TypeRow => ({
  id: a.id,
  name: a.name,
  count,
  get size() {
    return lookSub(appearanceLook(m, a));
  },
  get thumb() {
    return lookThumb(appearanceLook(m, a));
  },
});

export function lookGroups(m: Model): TypeGroup[] {
  const uses = appearanceUsages(m);
  const count = (id: Id) => {
    const u = uses.get(id);
    return u ? u.materials + u.types + u.faces : 0;
  };
  return appearanceTree(allAppearances(m.display)).map((b) => {
    const rows = b.leaves.flatMap((l) => l.items).map((a) => rowOf(m, a, count(a.id)));
    return {
      id: b.leaves[0]?.key ?? b.label,
      title: b.label,
      chip: '',
      sum: `${rows.length}`,
      folds: true,
      rows,
    };
  });
}

/** Povrch k otevření bez výběru: první použitý, jinak první v knihovně. */
export function firstLook(m: Model): Id | null {
  const all = appearanceTree(allAppearances(m.display)).flatMap((b) => b.leaves.flatMap((l) => l.items));
  const uses = appearanceUsages(m);
  return (all.find((a) => uses.has(a.id)) ?? all[0])?.id ?? null;
}

/** Čísla povrchu: míry dílce, nebo rozteč čar; natočení u obojího. */
export function lookDefs(m: Model, id: Id): FieldDef[] {
  const a = findAppearance(m.display, id);
  const hatch = a && appearanceHatch(m.display, a);
  if (!a || !hatch) return [];
  const command = 'appearance.update';
  const def = (f: string, label: string, k: string, value: number, patch: (v: number) => object) => ({
    id: f,
    label,
    k,
    v: 'pl',
    value,
    command,
    params: (v: number) => ({ appearanceId: id, ...patch(v) }),
  });
  const angle = {
    ...def('look-angle', 'Natočení', 'rot', a.angle, (v) => ({ angle: v })),
    unit: '°' as const,
  };
  const mod = hatch.module;
  if (!mod) {
    const pitch = patternPitch(appearanceHatch(m.display, { ...a, scale: 1 }) ?? hatch);
    if (!Number.isFinite(pitch) || pitch <= 0) return [angle];
    const now = Math.round(pitch * (a.scale ?? 1) * 10) / 10;
    return [def('look-pitch', 'Rozteč čar', 'tw', now, (v) => ({ scale: v / pitch })), angle];
  }
  const grid = isGridLook(m, a);
  const L = grid
    ? (['Rastr – šířka', 'Rastr – délka', 'Šířka profilu'] as const)
    : (['Šířka dílce', 'Výška dílce', 'Spára'] as const);
  return [
    def('look-width', L[0], 'tw', mod.width, (width) => ({ format: { width } })),
    def('look-height', L[1], 'th', mod.height, (height) => ({ format: { height } })),
    def('look-joint', L[2], 'gap', mod.joint, (joint) => ({ format: { joint } })),
    angle,
  ];
}

export function lookViews(m: Model, id: Id): TypeView[] {
  const a = findAppearance(m.display, id);
  if (!a) return [];
  const l = appearanceLook(m, a);
  const place = l.grid ? 'ceiling' : 'facade';
  return [
    { id: 'pl', label: 'Plocha', draw: (size) => areaPicture(l, size) },
    { id: 'po', label: 'Pohled', draw: (size) => elevationPicture(l, place, 'corner', size) },
    { id: 'd3', label: '3D', turns: true, draw: (size, _o, turn) => axoPicture(l, place, size, turn) },
  ];
}
