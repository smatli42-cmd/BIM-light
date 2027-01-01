// Validace typu stěny (plán stěn Z1): kladné tloušťky, platné materiály, jedno souvislé jádro,
// správné výškové pásy. Vrací seznam chyb česky (prázdný = platný typ).
import type { Id } from '../ids/index.ts';
import { coreGroups } from './composition.ts';
import {
  LAYER_FUNCTIONS,
  LAYER_LINES,
  LAYER_REVEALS,
  LAYER_WRAPS,
  type HeightBand,
  type WallType,
} from './types.ts';

function bandErrors(band: HeightBand, i: number, last: boolean, hasMaterial: (id: Id) => boolean): string[] {
  const where = `pás ${i + 1}`;
  const out: string[] = [];
  if (last && band.height !== null) out.push(`Poslední pás musí sahat až do vršku stěny (${where})`);
  if (!last && !(typeof band.height === 'number' && band.height > 0))
    out.push(`Výška pásu musí být kladná (${where})`);
  if (band.offset !== undefined && (last || !Number.isFinite(band.offset)))
    out.push(`Posun pásu musí být číslo a jen u pásu pod hlavním (${where})`);
  if (band.layers.length === 0) out.push(`Pás musí mít aspoň jednu vrstvu (${where})`);
  band.layers.forEach((l, j) => {
    const at = `${where}, vrstva ${j + 1}`;
    if (!(Number.isFinite(l.thickness) && l.thickness > 0))
      out.push(`Tloušťka vrstvy musí být kladná (${at})`);
    if (!hasMaterial(l.materialId)) out.push(`Materiál vrstvy neexistuje (${at})`);
    if (!LAYER_FUNCTIONS.includes(l.function)) out.push(`Neznámá funkce vrstvy (${at})`);
    if (l.reveal !== undefined && !LAYER_REVEALS.includes(l.reveal))
      out.push(`Neznámé zalomení vrstvy do ostění (${at})`);
    if (l.line !== undefined && !LAYER_LINES.includes(l.line)) out.push(`Neznámá čára vrstvy (${at})`);
    if (!Number.isFinite(l.extendTop) || !Number.isFinite(l.extendBottom))
      out.push(`Prodloužení vrstvy musí být číslo (${at})`);
  });
  if (coreGroups(band.layers) > 1) out.push(`Jádro musí být jedna souvislá skupina vrstev (${where})`);
  return out;
}

export function wallTypeErrors(type: WallType, hasMaterial: (id: Id) => boolean): string[] {
  const out: string[] = [];
  if (!type.name.trim()) out.push('Typ musí mít název');
  if (type.bands.length === 0) out.push('Typ musí mít aspoň jeden výškový pás');
  for (const w of [type.wrapEnds, type.wrapOpenings])
    if (w !== undefined && !LAYER_WRAPS.includes(w)) out.push(`Neznámé zakončení vrstev (${String(w)})`);
  type.bands.forEach((b, i) => out.push(...bandErrors(b, i, i === type.bands.length - 1, hasMaterial)));
  return out;
}
