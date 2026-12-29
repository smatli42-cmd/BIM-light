// Zátěžová zkouška: co musí platit po každém příkazu a na konci posloupnosti (zmrazený model, celistvost,
// uložení a otevření, výstupy – půdorysy, řezy, výkazy, výkresy, 3D).
import { dropUnusedOutlines } from '../../cabinet/board-outline-block.ts';
import { ceilingIssues } from '../../ceiling/check.ts';
import { solvedCeiling } from '../../ceiling/solve.ts';
import { checkFoundation } from '../../footing/check.ts';
import { checkIntegrity } from '../../integrity/check.ts';
import type { IntegrityIssue } from '../../integrity/types.ts';
import { nonFinitePath } from '../../model/non-finite.ts';
import type { Model } from '../../model/types.ts';
import { parseProject, serializeProject } from '../../persistence/project-file.ts';
import { composeSheet } from '../../sheet/compose.ts';
import { sourceDrawing } from '../../sheet/source.ts';
import type { SheetSourceKind } from '../../sheet/types.ts';
import { SolidScene } from '../../solids-3d/scene-solids.ts';

export interface Problem {
  /** Druh porušení; s pročištěnou zprávou tvoří otisk, podle kterého se nálezy slučují. */
  readonly kind: string;
  readonly message: string;
  readonly stack?: string;
}

/** Další výstup počítaný z modelu (export IFC dodá balíček ifc). */
export type Output = readonly [name: string, run: (m: Model) => unknown];

/** Zmrazí model do hloubky: kdo by ho měnil na místě, spadne – a s ním i Zpět, které drží staré modely. */
export function freezer(): <T>(v: T) => T {
  const seen = new WeakSet<object>();
  const walk = (v: unknown): void => {
    if (typeof v !== 'object' || v === null || seen.has(v)) return;
    seen.add(v);
    Object.freeze(v);
    for (const x of Object.values(v)) walk(x);
  };
  return (v) => {
    walk(v);
    return v;
  };
}

export const crash = (kind: string, e: unknown): Problem => ({
  kind,
  message: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
  ...(e instanceof Error && e.stack ? { stack: e.stack.split('\n').slice(0, 9).join('\n') } : {}),
});

/** Stejný obsah jako po zápisu do JSON: chybějící klíč = undefined, −0 = 0. */
export function sameData(a: unknown, b: unknown): boolean {
  if (a === b || (a !== a && b !== b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => sameData(x[k], y[k]));
}

/** První místo, kde se dva modely liší (cesta a obě hodnoty). */
export function firstDiff(a: unknown, b: unknown, at = ''): string {
  if (sameData(a, b)) return '';
  const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
  if (!obj(a) || !obj(b) || Array.isArray(a) !== Array.isArray(b))
    return `${at}: ${JSON.stringify(a)?.slice(0, 120)} × ${JSON.stringify(b)?.slice(0, 120)}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
    if (!sameData(a[k], b[k])) return firstDiff(a[k], b[k], `${at}/${k}`);
  return at;
}

const errorsOf = (issues: readonly IntegrityIssue[]) => issues.filter((i) => i.severity === 'error');

export const integrityOf = (m: Model): ReadonlySet<string> =>
  new Set(errorsOf(checkIntegrity(m)).map((i) => i.message));

export interface Sound {
  /** Porušení celistvosti, která model má (i zděděná). */
  readonly issues: ReadonlySet<string>;
  readonly problem: Problem | null;
}

/** Model nemá nové porušení proti `before` a po uložení a otevření je stejný. */
export function soundness(before: ReadonlySet<string>, m: Model): Sound {
  const r = parseProject(serializeProject(m));
  if (!r.ok) return { issues: before, problem: { kind: 'uložení', message: r.error } };
  // Kontrolu celistvosti udělalo už otevření souboru (stejný dotaz jako model.integrity).
  const found = errorsOf(r.issues);
  const issues = new Set(found.map((i) => i.message));
  const hit = found.find((i) => !before.has(i.message));
  if (hit)
    return {
      issues,
      problem: { kind: 'celistvost', message: `${hit.kind} ${hit.part}.${hit.field}: ${hit.message}` },
    };
  // Opuštěná pracovní kresba obrysu dílce se při otevření zahazuje schválně (board-outline-block.ts).
  const diff = firstDiff(dropUnusedOutlines(m), r.model);
  return { issues, problem: diff ? { kind: 'uložení', message: `po otevření se liší ${diff}` } : null };
}

const SOURCES: readonly (readonly [SheetSourceKind, keyof Model])[] = [
  ['view', 'views'],
  ['section', 'sections'],
  ['roomElevation', 'roomElevations'],
  ['schedule', 'schedules'],
  ['view3d', 'views3d'],
];

interface Skipped {
  readonly kind: string;
  readonly id?: string;
  readonly reason: string;
}

/** Vynechání, které program dělá schválně a uživateli ho řekne. */
function expected(m: Model, x: Skipped): boolean {
  // Skříň celá nad střechou nemá díly (nález RD-8, čeká na uživatele).
  if (x.kind === 'cabinet') return x.reason === 'nemá žádné těleso';
  // Parcela a síť bez polohy projektu v S-JTSK do IFC nejdou; hlášení exportu to řekne.
  if (x.reason === 'projekt nemá polohu v S-JTSK') return true;
  // Podhled v neuzavřené místnosti nebo celý nad střechou plochu nemá; kontrola modelu na to upozorní.
  if (x.kind === 'ceiling') {
    const s = solvedCeiling(m, x.id ?? '');
    return !!s && ceilingIssues(m, s).some((i) => i.kind === 'noShape');
  }
  // Základ celý v jiném (R1225-1) nebo bez výšky (VO2612-1) tvar nemá; kontrola modelu na to upozorní.
  if (x.kind !== 'footing') return false;
  return checkFoundation(m).some(
    (i) => (i.kind === 'footingBuried' || i.kind === 'footingFlat') && i.wallIds.includes(x.id ?? ''),
  );
}

function attempt(m: Model, what: string, run: () => unknown): Problem | null {
  try {
    const r = run();
    const skipped = (r as { skipped?: Skipped[] } | null)?.skipped ?? [];
    const s = skipped.find((x) => !expected(m, x));
    if (s) return { kind: `výstup ${what}`, message: `nevykreslený prvek ${s.kind}: ${s.reason}` };
    const bad = typeof r === 'object' ? nonFinitePath(r) : null;
    return bad ? { kind: `výstup ${what}`, message: `nečíslo v ${bad}` } : null;
  } catch (e) {
    return crash(`výstup ${what}`, e);
  }
}

const solids = (m: Model) => {
  const view = Object.values(m.views)[0];
  return view ? new SolidScene().solids(m, view, { openCabinets: true }) : null;
};

/** Spočítá všechny výstupy modelu; vrátí všechny, které spadly, vynechaly prvek nebo obsahují nečíslo. */
export function outputProblems(m: Model, extra: readonly Output[] = []): Problem[] {
  const out: (Problem | null)[] = [];
  for (const [kind, part] of SOURCES)
    for (const id of Object.keys(m[part] as object))
      out.push(attempt(m, kind, () => sourceDrawing(m, { kind, id })));
  for (const id of Object.keys(m.sheets)) out.push(attempt(m, 'výkres', () => composeSheet(m, id)));
  out.push(attempt(m, '3D', () => solids(m)));
  for (const [name, run] of extra) out.push(attempt(m, name, () => run(m)));
  return out.filter((p) => p !== null);
}

/** Otisk nálezu: zpráva bez id, čísel a názvů v uvozovkách. */
export const signature = (p: Problem): string =>
  `${p.kind} | ${p.message
    .replace(/[0-3][0-9A-Za-z_$]{21}/g, 'ID')
    .replace(/„[^“]*“/g, '„…“')
    .replace(/-?\d+(\.\d+)?(e[+-]?\d+)?/g, '#')
    .slice(0, 160)}`;
