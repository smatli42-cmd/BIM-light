// Zkušební zadání PM4 (navrh-pdf-podklad část 9) – čtení výkresu: hráč volá nástroje mostu přes Router
// (nástroje PDF jsou asynchronní) a sestaví tabulku „co jsem přečetl“: pohledy, díly z legendy, rozměry
// obrysů v pohledech a sporné kóty jako otázky pro uživatele.
import type { McpResult } from '../src/bridge.ts';
import type { Router } from '../src/router.ts';
import { payload, ToolError } from './harness.ts';

type Obj = Record<string, unknown>;

export class RouterPlayer {
  readonly log: string[] = [];
  constructor(private readonly router: Router) {}

  async call<T = Obj>(tool: string, args: Obj = {}): Promise<T> {
    this.log.push(tool);
    const r: McpResult = await this.router.callTool(tool, args);
    const data = payload(r) as T & { error?: { code: string; message: string } };
    if (r.isError) throw new ToolError(tool, data.error?.code ?? '?', data.error?.message ?? '?');
    return data;
  }

  /** command_run: příkaz nebo dotaz jádra. */
  run = <T = Obj>(name: string, args: Obj) => this.call<T>('command_run', { name, args });
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface Outline {
  id: number;
  box: Box;
  points: [number, number][];
  bulges: number[];
}
interface Region {
  id: string;
  kind: string;
  title?: string;
  scale?: { scale: number };
}
export interface ReadView {
  region: string;
  kind: string;
  title: string;
  scale: number;
  /** Obrysy ve skutečných mm (rámec = měřítko oblasti). */
  outlines: Outline[];
}
export interface ReadTable {
  sheet: string;
  views: ReadView[];
  /** Řádky legendy: číslo, název, materiál. */
  parts: { mark: string; name: string; material: string }[];
  /** Rozměry obrysů po pohledech: „20 × 650“ × počet. */
  sizes: Record<string, Record<string, number>>;
  /** Sporné kóty – otázky pro uživatele, ne tiché rozhodnutí. */
  questions: string[];
}

const r0 = (x: number) => Math.round(x);
export const sizeOf = (b: Box) => `${r0(b.x1 - b.x0)} × ${r0(b.y1 - b.y0)}`;

async function legend(p: RouterPlayer, sheet: string, regions: Region[]): Promise<ReadTable['parts']> {
  const reg = regions.find((r) => r.kind === 'legend');
  if (!reg) return [];
  const q = await p.call<{ items: { str: string; at: [number, number] }[] }>('pdf_query', {
    sheet,
    region: reg.id,
    kinds: ['text'],
  });
  const rows = new Map<number, { str: string; x: number }[]>();
  for (const t of q.items) {
    const y = r0(t.at[1]);
    rows.set(y, [...(rows.get(y) ?? []), { str: t.str, x: t.at[0] }]);
  }
  return [...rows.values()]
    .map((cells) => cells.sort((a, b) => a.x - b.x).map((c) => c.str))
    .filter((c) => c.length === 3 && /^\d+$/.test(c[0] ?? ''))
    .map(([mark = '', name = '', material = '']) => ({ mark, name, material }));
}

/** Přečte výkres: pdf_open, legenda (pdf_query), obrysy pohledů (pdf_outlines), kóty (pdf_dims). */
export async function readSheet(p: RouterPlayer, path: string): Promise<ReadTable> {
  const o = await p.call<{ sheet: string; regions: Region[] }>('pdf_open', { path });
  const views: ReadView[] = [];
  for (const r of o.regions.filter((x) => x.kind === 'plan' || x.kind === 'elevation')) {
    const scale = r.scale?.scale ?? 1;
    const got = await p.call<{ outlines: Outline[] }>('pdf_outlines', {
      sheet: o.sheet,
      region: r.id,
      frame: { scale },
      limit: 100,
    });
    views.push({ region: r.id, kind: r.kind, title: r.title ?? '', scale, outlines: got.outlines });
  }
  const sizes: ReadTable['sizes'] = {};
  for (const v of views) {
    const count: Record<string, number> = {};
    for (const x of v.outlines) count[sizeOf(x.box)] = (count[sizeOf(x.box)] ?? 0) + 1;
    sizes[v.region] = count;
  }
  const dims = await p.call<{ regions: { region: string; questions: { text: string }[] }[] }>('pdf_dims', {
    sheet: o.sheet,
  });
  const questions = dims.regions.flatMap((r) => r.questions.map((q) => `${r.region}: ${q.text}`));
  return { sheet: o.sheet, views, parts: await legend(p, o.sheet, o.regions), sizes, questions };
}
