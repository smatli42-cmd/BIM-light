// Zátěžová zkouška mezipamětí: po každé úpravě se půdorys, řez, výkaz i 3D spočítají tak, jak je počítá program
// (s pamětí z předchozích modelů), a porovnají se s výpočtem od začátku nad kopií modelu, kterou žádná paměť nezná.
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import { sequentialIds } from '../../ids/index.ts';
import { ModelLru } from '../../memo/model-memo.ts';
import type { Model } from '../../model/types.ts';
import { scheduleTable } from '../../schedule/table.ts';
import { drawSection } from '../../section/draw.ts';
import { composeSheet } from '../../sheet/compose.ts';
import { sourceDrawing } from '../../sheet/source.ts';
import type { SheetSourceKind } from '../../sheet/types.ts';
import { SolidScene } from '../../solids-3d/scene-solids.ts';
import { rng } from '../../standards/fuzz.ts';
import { drawView } from '../../view/draw-view.ts';
import type { Problem } from './checks.ts';
import { randomParams } from './params.ts';

type Results = ReadonlyMap<string, unknown>;

/** Nejvýš tolik se smí lišit čísla (mm). */
const NEAR = 1e-3;

/** První rozdíl dvou výsledků (cesta a hodnoty); '' = shodné. Funkce se neporovnávají. */
function difference(a: unknown, b: unknown, at = ''): string {
  if (Object.is(a, b) || (typeof a === 'function' && typeof b === 'function')) return '';
  if (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= NEAR) return '';
  const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
  if (!obj(a) || !obj(b) || Array.isArray(a) !== Array.isArray(b))
    return `${at}: ${JSON.stringify(a)?.slice(0, 160)} × ${JSON.stringify(b)?.slice(0, 160)}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = difference(a[k], b[k], `${at}/${k}`);
    if (d) return d;
  }
  return '';
}

const guarded = (run: () => unknown): unknown => {
  try {
    return run();
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
};

/** Výstup s vlastní pamětí mezi modely (okno 3D v aplikaci): `live` ji používá, `fresh` počítá od nuly. */
export interface LiveOutput {
  readonly name: string;
  readonly live: (m: Model) => unknown;
  readonly fresh: (m: Model) => unknown;
}

const REGISTRY = createCoreRegistry();
const QUERIES = REGISTRY.listQueries();
const TRIES = 4;

/** Kresby a tabulky, které umí ukázat výkres, a výkresy samy. */
const KINDS: readonly (readonly [string, SheetSourceKind, keyof Model])[] = [
  ['pohled na stěnu', 'roomElevation', 'roomElevations'],
  ['3D kresba', 'view3d', 'views3d'],
];

/** Přidá výstup pod jménem. */
type Put = (name: string, run: () => unknown) => void;

function drawings(m: Model, put: Put, deep: boolean) {
  for (const id of Object.keys(m.views)) put(`půdorys ${id}`, () => drawView(m, id));
  for (const id of Object.keys(m.sections)) put(`řez ${id}`, () => drawSection(m, id));
  for (const id of Object.keys(m.schedules)) put(`výkaz ${id}`, () => scheduleTable(m, id));
  if (!deep) return;
  for (const [name, kind, part] of KINDS)
    for (const id of Object.keys(m[part] as object))
      put(`${name} ${id}`, () => sourceDrawing(m, { kind, id }));
  for (const id of Object.keys(m.sheets)) put(`výkres ${id}`, () => composeSheet(m, id));
}

/** Dotazy registru (kontroly, legendy, popisy, výměry); parametry závisí jen na obsahu modelu. */
function queries(m: Model, put: Put) {
  const ed = new Editor(m, { registry: REGISTRY, newId: sequentialIds() });
  // Náhodné parametry dotaz často odmítne; zkusí se několik sad, dokud neodpoví.
  const ask = (name: string, schema: Parameters<typeof randomParams>[2], i: number) => {
    let reply: unknown;
    for (let k = 1; k <= TRIES; k++) {
      const r = ed.query(name, randomParams(m, name, schema, rng(i * TRIES + k)));
      if (r.ok) return r;
      reply = r;
    }
    return reply;
  };
  QUERIES.forEach((q, i) => put(`dotaz ${q.name}`, () => ask(q.name, q.params, i)));
}

/** Všechny výstupy modelu; `scene` drží tělesa mezi modely jako okno 3D. */
function resultsOf(m: Model, scene: SolidScene, deep: boolean): Map<string, unknown> {
  const out = new Map<string, unknown>();
  const put: Put = (name, run) => void out.set(name, guarded(run));
  if (deep) queries(m, put);
  drawings(m, put, deep);
  const view = Object.values(m.views)[0];
  if (view) put('3D', () => [...scene.solids(m, view, { openCabinets: true })]);
  return out;
}

export interface StaleOptions {
  /** Porovnat i pohledy na stěny, 3D kresby, výkresy a všechny dotazy registru (asi 4× pomalejší). */
  readonly deep?: boolean;
  readonly live?: readonly LiveOutput[];
}

/** Kopie modelu, jako by se otevřel soubor: žádná paměť podle objektů ji nezná. */
const reopened = (m: Model) => JSON.parse(JSON.stringify(m)) as Model;

/** Výstupy modelu z čistého souboru (porovnání s jiným procesem). */
export const freshResults = (m: Model): Results => resultsOf(reopened(m), new SolidScene(), true);

export class StaleCheck {
  private readonly scene = new SolidScene();
  /** Jen poslední modely: historie Zpět drží všechny a výsledky by zaplnily paměť (spadl proces zkoušky). */
  private readonly exact = new ModelLru<Results>(3);

  constructor(private readonly o: StaleOptions = {}) {}

  /** Výstupy jako v programu, bez porovnání (náhled příkazu, kroky před tím sledovaným). */
  warm(m: Model): Results {
    const out = resultsOf(m, this.scene, !!this.o.deep);
    for (const x of this.o.live ?? [])
      out.set(
        x.name,
        guarded(() => x.live(m)),
      );
    return out;
  }

  private fresh(m: Model): Results {
    const copy = reopened(m);
    const out = resultsOf(copy, new SolidScene(), !!this.o.deep);
    for (const x of this.o.live ?? [])
      out.set(
        x.name,
        guarded(() => x.fresh(copy)),
      );
    return out;
  }

  /** Liší se výstup s pamětí od výpočtu od začátku? */
  check(m: Model): Problem | null {
    const now = this.warm(m);
    const want = this.exact.take(m, '', () => this.fresh(m));
    for (const [what, value] of now) {
      const d = difference(value, want.get(what));
      if (d)
        return {
          kind: `mezipaměť ${what.startsWith('dotaz') ? what : what.replace(/ \S{22}$/, '')}`,
          message: `${what} se liší od výpočtu od začátku v ${d}`,
        };
    }
    return null;
  }
}
