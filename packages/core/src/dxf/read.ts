// Text DXF → obsah souboru: hlavička, hladiny, bloky a entity modelového prostoru.
import type { LineType } from '../style/types.ts';
import { aciColor, lineTypeOf, penOfWeight, trueColor } from './aci.ts';
import { readSections } from './tokens.ts';
import type { DxfBlock, DxfFile, DxfLayer, Pair, Rec } from './types.ts';
import { flag, numOf, strOf } from './values.ts';

export const keyOf = (name: string): string => name.trim().toUpperCase();

/** Hodnota, nebo `fallback`, když je nečitelná (tabulky a hlavička import nezastaví). */
function safe<T>(read: () => T, fallback: T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}

function layerOf(r: Rec): DxfLayer {
  const name = (strOf(r, 2) ?? '0').trim();
  const aci = safe(() => numOf(r, 62, 7), 7);
  const rgb = safe(() => numOf(r, 420, -1), -1);
  const frozen = safe(() => flag(r, 70, 1), false);
  return {
    name,
    color: rgb >= 0 ? trueColor(rgb) : aciColor(aci),
    lineType: lineTypeOf(strOf(r, 6) ?? '') satisfies LineType,
    pen: safe(() => penOfWeight(numOf(r, 370, -3)), null),
    hidden: aci < 0 || frozen || keyOf(name) === 'DEFPOINTS',
    frozen,
  };
}

/** Hodnota proměnné hlavičky ($INSUNITS…). */
function headerValue(header: readonly Pair[], name: string): string | undefined {
  const i = header.findIndex(([c, v]) => c === 9 && v.trim().toUpperCase() === name);
  return i < 0 ? undefined : header[i + 1]?.[1];
}

function blocksOf(records: readonly Rec[]): Map<string, DxfBlock> {
  const out = new Map<string, DxfBlock>();
  let cur: DxfBlock | null = null;
  for (const r of records) {
    if (r.type === 'BLOCK') {
      const name = (strOf(r, 2) ?? '').trim();
      // Externí reference (70 & 4, 8, 32) nemá v souboru vlastní kresbu.
      const base = safe(() => ({ x: numOf(r, 10, 0), y: numOf(r, 20, 0) }), { x: 0, y: 0 });
      cur = name ? { name, base, records: [] } : null;
      if (cur) out.set(keyOf(name), cur);
    } else if (r.type === 'ENDBLK') cur = null;
    else cur?.records.push(r);
  }
  return out;
}

/** Přečte textové DXF; nečitelný soubor = `DxfError`. */
export function readDxfFile(text: string): DxfFile {
  const { header, records, truncated } = readSections(text);
  const layers = new Map<string, DxfLayer>();
  for (const r of records['TABLES'] ?? [])
    if (r.type === 'LAYER') {
      const l = layerOf(r);
      layers.set(keyOf(l.name), l);
    }
  const units = Number(headerValue(header, '$INSUNITS') ?? 0);
  return {
    insunits: Number.isInteger(units) ? units : 0,
    layers,
    blocks: blocksOf(records['BLOCKS'] ?? []),
    entities: records['ENTITIES'] ?? [],
    truncated,
  };
}
