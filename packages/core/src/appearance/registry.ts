// Knihovna povrchů: skupiny dat, kontrola při startu a kopie do projektu (jako knihovna šraf, základ 34).
import { libraryHatch } from '../hatch/registry.ts';
import { DREVO_BETON_ZDIVO } from './library/drevo-beton-zdivo.ts';
import { OMITKY_DLAZBY_KAMEN } from './library/omitky-dlazby-kamen.ts';
import { KRYTINY_KOV_SKLO_TEREN } from './library/krytiny-kov-sklo-teren.ts';
import { MATERIALY } from './library/materialy.ts';
import { APPEARANCE_CATEGORY_KEYS, type Appearance } from './types.ts';

export const APPEARANCE_LIBRARY_ID = 'bim-light-appearances';

const ID = /^povrch\.[a-z0-9-]+$/;
const COLOR = /^#[0-9a-f]{6}$/;

/** Chyby jednoho povrchu (prázdné = v pořádku); `hatch` = je šrafa dostupná. */
export function appearanceErrors(a: Appearance, hatch: (id: string) => boolean): string[] {
  const out: string[] = [];
  const need = (ok: boolean, what: string) => ok || out.push(`${a.id}: ${what}`);
  need(ID.test(a.id), 'id musí být „povrch.slug“');
  need(!!a.name.trim(), 'chybí název');
  need(APPEARANCE_CATEGORY_KEYS.includes(a.category), `neznámá kategorie ${a.category}`);
  need(COLOR.test(a.color), 'barva musí být #rrggbb');
  need(a.hatchId === null || hatch(a.hatchId), `šrafa ${a.hatchId} neexistuje`);
  need(Number.isFinite(a.angle), 'natočení není číslo');
  const f = a.format;
  need(!f || (f.width > 0 && f.height > 0 && f.joint >= 0), 'formát dílce musí být kladný');
  need(a.scale === undefined || a.scale > 0, 'měřítko musí být kladné');
  need(!a.texture || /^https:\/\//.test(a.texture.url), 'textura musí být odkaz https');
  return out;
}

function build(groups: readonly (readonly Appearance[])[]): readonly Appearance[] {
  const list = groups.flat();
  const ids = new Set<string>();
  const errors = list.flatMap((a) => {
    const dup = ids.has(a.id) ? [`${a.id}: id se opakuje`] : [];
    ids.add(a.id);
    const hatch = (id: string) => libraryHatch(id)?.units === 'model';
    return [...dup, ...appearanceErrors(a, hatch)];
  });
  if (errors.length) throw new Error(`Knihovna povrchů je neplatná: ${errors.join('; ')}`);
  return list;
}

/** Výchozí knihovna povrchů (navrh-povrchove-srafy 4.6), seřazená podle kategorií. */
export const APPEARANCE_LIBRARY: readonly Appearance[] = build([
  DREVO_BETON_ZDIVO,
  OMITKY_DLAZBY_KAMEN,
  KRYTINY_KOV_SKLO_TEREN,
  MATERIALY,
]);

export const libraryAppearance = (id: string): Appearance | undefined =>
  APPEARANCE_LIBRARY.find((a) => a.id === id);

/** Kopie povrchu z knihovny do projektu s odkazem na původ (základ 21). */
export const appearanceCopy = (a: Appearance): Appearance => ({
  ...a,
  source: { libraryId: APPEARANCE_LIBRARY_ID, itemId: a.id, version: a.version },
});
