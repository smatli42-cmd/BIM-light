// Vlastní předlohy podhledů v projektu (pokyn uživatele 2026-12-28: šablona nese všechno, co si uživatel uloží).
// Záznam = předloha s id; stejnou předlohu drží i prohlížeč, seznam v panelu je sjednocení obou.
import { sameContent } from '../clipboard/remap.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CeilingPreset } from './presets.ts';

export interface OwnCeilingPreset extends CeilingPreset {
  readonly id: Id;
}

/** Předloha bez id záznamu (tvar pro ceiling.create a prohlížeč). */
export const presetBody = ({ id: _i, ...p }: OwnCeilingPreset): CeilingPreset => p;

export const projectPresets = (m: Model): OwnCeilingPreset[] => Object.values(m.ceilingPresets);

export interface PresetRow {
  /** Název u předlohy z prohlížeče, jinak id záznamu projektu. */
  readonly key: string;
  readonly preset: CeilingPreset;
  readonly browser: boolean;
  /** Id záznamu projektu, když ji má i projekt. */
  readonly projectId?: Id;
}

/** Předlohy projektu a prohlížeče dohromady: stejné jednou, stejný název s jiným obsahem obě. */
export function presetRows(m: Model, browser: readonly CeilingPreset[]): PresetRow[] {
  const own = projectPresets(m);
  const same = (p: CeilingPreset) => own.find((x) => sameContent(presetBody(x), p));
  const rows = browser.map((p): PresetRow => {
    const hit = same(p);
    return { key: p.name, preset: p, browser: true, ...(hit && { projectId: hit.id }) };
  });
  const used = new Set(rows.map((r) => r.projectId));
  const rest = own.filter((x) => !used.has(x.id) && !browser.some((p) => sameContent(presetBody(x), p)));
  return [
    ...rows,
    ...rest.map((x): PresetRow => ({ key: x.id, preset: presetBody(x), browser: false, projectId: x.id })),
  ];
}
