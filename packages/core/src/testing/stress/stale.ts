// Zátěžová zkouška mezipamětí: po každé úpravě se půdorys, řez, výkaz i 3D spočítají tak, jak je počítá program
// (s pamětí z předchozích modelů), a porovnají se s výpočtem od začátku nad kopií modelu, kterou žádná paměť nezná.
import { ModelLru } from '../../memo/model-memo.ts';
import type { Model } from '../../model/types.ts';
import { scheduleTable } from '../../schedule/table.ts';
import { drawSection } from '../../section/draw.ts';
import { SolidScene } from '../../solids-3d/scene-solids.ts';
import { drawView } from '../../view/draw-view.ts';
import type { Problem } from './checks.ts';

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

/** Všechny výstupy modelu; `scene` drží tělesa mezi modely jako okno 3D. */
function resultsOf(m: Model, scene: SolidScene): Results {
  const out = new Map<string, unknown>();
  for (const id of Object.keys(m.views))
    out.set(
      `půdorys ${id}`,
      guarded(() => drawView(m, id).primitives),
    );
  for (const id of Object.keys(m.sections))
    out.set(
      `řez ${id}`,
      guarded(() => drawSection(m, id).primitives),
    );
  for (const id of Object.keys(m.schedules))
    out.set(
      `výkaz ${id}`,
      guarded(() => scheduleTable(m, id)),
    );
  const view = Object.values(m.views)[0];
  if (view)
    out.set(
      '3D',
      guarded(() => [...scene.solids(m, view, { openCabinets: true })]),
    );
  return out;
}

export class StaleCheck {
  private readonly scene = new SolidScene();
  /** Jen poslední modely: historie Zpět drží všechny a výsledky by zaplnily paměť (spadl proces zkoušky). */
  private readonly exact = new ModelLru<Results>(3);

  /** Výstupy jako v programu, bez porovnání (náhled příkazu, kroky před tím sledovaným). */
  warm(m: Model): Results {
    return resultsOf(m, this.scene);
  }

  /** Liší se výstup s pamětí od výpočtu od začátku? */
  check(m: Model): Problem | null {
    const now = this.warm(m);
    const want = this.exact.take(m, '', () =>
      resultsOf(JSON.parse(JSON.stringify(m)) as Model, new SolidScene()),
    );
    for (const [what, value] of now) {
      const d = difference(value, want.get(what));
      if (d)
        return {
          kind: `mezipaměť ${what.split(' ')[0]}`,
          message: `${what} se liší od výpočtu od začátku v ${d}`,
        };
    }
    return null;
  }
}
