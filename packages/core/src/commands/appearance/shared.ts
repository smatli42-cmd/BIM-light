// Společné části příkazů povrchu (navrh-povrchove-srafy 4.2; Rozhodl Code 24): kontrola a uložení povrchu
// do projektu, volné id, formát dílce a měřítko čárové šrafy, normalizace kódu odstínu NCS / RAL.
import { appearanceErrors, libraryAppearance } from '../../appearance/registry.ts';
import type { Appearance, AppearanceCategory, AppearanceFormat } from '../../appearance/types.ts';
import { coveringTile } from '../../covering/look.ts';
import { normalizeShade, TILE_REQUIRED_KINDS } from '../../covering/types.ts';
import { findHatch } from '../../hatch/project.ts';
import { hatchCopy, libraryHatch } from '../../hatch/registry.ts';
import type { HatchModule } from '../../hatch/types.ts';
import type { Model } from '../../model/types.ts';
import { slug } from '../hatch/hatch.ts';
import { fail } from '../types.ts';

/**
 * Obklad, dlažba a sokl potřebují povrch s dílcem (Rozhodl Code 24): změna nebo náhrada povrchu nesmí typu
 * tiše vzít spárořez (kontrola rozdílu). Vrací `after`, jinak chyba s názvy typů.
 */
export function keepTiles(before: Model, after: Model): Model {
  const lost = Object.values(after.coveringTypes).filter((t) => {
    const was = before.coveringTypes[t.id];
    return (
      TILE_REQUIRED_KINDS.includes(t.kind) && was && coveringTile(before, was) && !coveringTile(after, t)
    );
  });
  if (lost.length)
    fail(
      'invalid',
      `Povrch používá ${lost.map((t) => `„${t.name}“`).join(', ')} – obklad, dlažba a sokl potřebují šrafu ` +
        'z dílců (formát). Zvolte šrafu s dílcem, nebo typu dejte vlastní kopii (appearance.own).',
    );
  return after;
}

export interface Fields {
  name?: string;
  category?: AppearanceCategory;
  color?: string;
  colorRef?: string;
  hatchId?: string | null;
  angle?: number;
  pen?: number;
  lineColor?: string;
  format?: Partial<AppearanceFormat> | null;
  scale?: number | null;
}

/** Formát po úpravě: jen měněná pole přes platný dílec; null = rozměr šrafy. */
function formatOf(module: HatchModule, f0: AppearanceFormat | undefined, p: Fields['format']) {
  if (p === null) return undefined;
  if (!p) return f0;
  const f = { ...module, ...f0, ...p };
  if (!(f.width > 0 && f.height > 0 && f.joint >= 0)) fail('invalid', 'Formát dílce musí být kladný');
  return { width: f.width, height: f.height, joint: f.joint, ...(f.bond && { bond: f.bond }) };
}

/** Formát a měřítko po úpravě (Rozhodl Code 24): formát jen u šrafy s dílcem, měřítko jen u čárové. */
export function sized(model: Model, a: Appearance, p: Fields): Appearance {
  const { format: f0, scale: s0, ...rest } = a;
  const h = a.hatchId ? (findHatch(model.display, a.hatchId) ?? libraryHatch(a.hatchId)) : undefined;
  const module = h?.units === 'model' ? h.module : undefined;
  if (p.format && !module) fail('invalid', 'Formát dílce má jen povrch se šrafou z dílců (module)');
  if (p.scale && (!h || module)) fail('invalid', 'Měřítko roztečí má jen povrch s čárovou šrafou');
  const format = module && formatOf(module, f0, p.format);
  const scale = p.scale === null ? undefined : (p.scale ?? s0);
  return { ...rest, ...(format && { format }), ...(!module && h && scale && scale !== 1 && { scale }) };
}

/** Kód odstínu NCS / RAL (normalizovaný jako ve výpisu úprav); prázdný = žádný. */
export function shadeOf(a: Appearance): Appearance {
  const { colorRef, ...rest } = a;
  if (colorRef === undefined) return a;
  const n = normalizeShade(colorRef);
  if (n === null) fail('invalid', 'Kód odstínu začíná NCS nebo RAL (např. NCS S 0502-Y, RAL 9010)');
  return n ? { ...rest, colorRef: n } : rest;
}

/** Uloží povrch do projektu po kontrole (a kopii jeho šrafy z knihovny). */
export function putAppearance(model: Model, a: Appearance): Model {
  const hatch = (id: string) => findHatch(model.display, id)?.units === 'model';
  const errors = appearanceErrors({ ...a, color: a.color.toLowerCase() }, hatch);
  if (errors.length) fail('invalid', errors.join('; '));
  let display = { ...model.display, appearances: { ...model.display.appearances, [a.id]: a } };
  const lib = a.hatchId && !display.hatches[a.hatchId] ? libraryHatch(a.hatchId) : undefined;
  if (lib) display = { ...display, hatches: { ...display.hatches, [lib.id]: hatchCopy(lib) } };
  return { ...model, display };
}

export const freeId = (model: Model, name: string): string => {
  const base = `povrch.${slug(name)}`;
  let id = base;
  for (let i = 2; model.display.appearances?.[id] || libraryAppearance(id); i++) id = `${base}-${i}`;
  return id;
};

export const lower = <T extends Fields>(p: T): T => ({
  ...p,
  ...(p.color && { color: p.color.toLowerCase() }),
  ...(p.lineColor && { lineColor: p.lineColor.toLowerCase() }),
});
