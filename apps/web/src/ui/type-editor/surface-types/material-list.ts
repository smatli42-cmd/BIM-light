// Seznam materiálů po kategoriích a pohledy náhledu (docs/maketa-editor-typu-ostatni.md 2.10). V řezu kreslí
// materiál stejná šrafa jako výkres, ve skladbě je první typ, který ho používá.
import { MATERIAL_CATEGORIES, type Id, type Material, type Model } from '@bim-light/core';
import { mm } from '../../field-picture/drawing.ts';
import {
  materialPicture,
  materialStack,
  materialStackPicture,
  materialThumb,
  materialUses,
} from '../../surface-picture/index.ts';
import type { TypeGroup, TypeView } from '../shell/types.ts';
import { counted } from './parts.tsx';

const num = (v: number) => v.toLocaleString('cs-CZ', { maximumFractionDigits: 4 });

/** „λ 0,45 · 1 400 kg/m³“, bez hodnoty „bez λ“. */
export const physicsText = (m: Pick<Material, 'lambda' | 'density'>): string =>
  [m.lambda === null ? 'bez λ' : `λ ${num(m.lambda)}`, m.density === null ? '' : `${mm(m.density)} kg/m³`]
    .filter(Boolean)
    .join(' · ');

export const materialGroups = (m: Model): TypeGroup[] =>
  MATERIAL_CATEGORIES.map((cat) => ({
    id: cat,
    title: cat,
    chip: '',
    sum: '',
    rows: Object.values(m.materials)
      .filter((x) => x.category === cat)
      .sort((a, b) => a.name.localeCompare(b.name, 'cs', { numeric: true }))
      .map((x) => ({
        id: x.id,
        name: x.name,
        size: physicsText(x),
        count: materialUses(m, x.id).length,
        thumb: materialThumb(m, x),
      })),
  }));

/** První použitý materiál v pořadí seznamu. */
export function firstMaterial(m: Model): Id | null {
  const rows = materialGroups(m).flatMap((g) => g.rows);
  return (rows.find((r) => r.count) ?? rows[0])?.id ?? null;
}

export function materialViews(m: Model, id: Id): TypeView[] {
  if (!m.materials[id]) return [];
  return [
    { id: 'pl', label: 'V řezu', draw: (size) => materialPicture(m, id, size) },
    {
      id: 'sk',
      label: 'Ve skladbě',
      draw: (size) => materialStackPicture(m, id, materialStack(m, id), size),
    },
  ];
}

const STACKS = ['stěna', 'deska', 'střecha', 'skladba'];

/** „5 skladeb“, když materiál drží i trám, zábradlí nebo nábytek, „7 míst“. */
export function usesCount(m: Model, id: Id): string {
  const uses = materialUses(m, id);
  return uses.every((u) => STACKS.includes(u.kind))
    ? counted(uses.length, ['skladba', 'skladby', 'skladeb'])
    : counted(uses.length, ['místo', 'místa', 'míst']);
}

/** „5 skladeb · 0 dílů“. */
export function usesSum(m: Model, id: Id): string {
  const uses = materialUses(m, id);
  const stacks = uses.filter((u) => STACKS.includes(u.kind)).length;
  return `${counted(stacks, ['skladba', 'skladby', 'skladeb'])} · ${counted(uses.length - stacks, ['díl', 'díly', 'dílů'])}`;
}
