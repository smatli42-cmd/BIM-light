// Grafika na dílcích ve výpisu a v dotazu (atyp A6): „Grafika: čelo pultu, potisk, 600 × 200, logo.svg“.
import { SYMBOLS } from '../asset/index.ts';
import type { Model } from '../model/types.ts';
import { TECHNIQUES, type CabinetGraphic } from './graphic-types.ts';
import { graphicDepth, graphicsOf } from './graphic.ts';
import type { Cabinet } from './types.ts';

const cz = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

/** Co grafika ukazuje: název piktogramu, text v uvozovkách nebo název souboru. */
export function graphicLabel(m: Pick<Model, 'assets'> | undefined, g: CabinetGraphic): string {
  const s = g.source;
  if (s.kind === 'text') return `„${s.text}“`;
  if (s.kind === 'symbol') return `piktogram ${SYMBOLS[s.symbol]?.name ?? s.symbol}`;
  return m?.assets?.[s.assetId]?.name ?? 'chybějící soubor';
}

/** Provedení s hloubkou a barvou („gravura 0,5 mm“, „potisk #1d4f91“). */
export function techniqueLabel(g: CabinetGraphic): string {
  const depth = graphicDepth(g);
  const rule = TECHNIQUES[g.technique];
  return [rule?.name ?? g.technique, depth ? `${cz(depth)} mm` : '', g.color ?? ''].filter(Boolean).join(' ');
}

export interface GraphicRow {
  readonly name: string;
  readonly kind: 'graphic';
  readonly length: number;
  readonly width: number;
  readonly count: number;
}

/** Řádky výpisu; stejná grafika na stejně pojmenovaných dílcích sečtená. */
export function graphicRows(m: Model | undefined, c: Cabinet): GraphicRow[] {
  const rows = new Map<string, GraphicRow>();
  for (const { f, b } of graphicsOf(c)) {
    const g = f.graphic;
    const size = `${cz(g.width)} × ${cz(g.height)}`;
    const name = `Grafika: ${b.name}, ${techniqueLabel(g)}, ${size}, ${graphicLabel(m, g)}`;
    const [length, width] = [Math.round(g.width), Math.round(g.height)];
    rows.set(name, { name, kind: 'graphic', length, width, count: (rows.get(name)?.count ?? 0) + 1 });
  }
  return [...rows.values()];
}
