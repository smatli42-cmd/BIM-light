// Automatické kóty v editoru skříně (připomínka uživatele – kóty 5): kóty pohledu editoru, a co znamená
// přepsat jejich číslo – změna rozměru dílu stejně jako u kót-políček čela: světlost nebo čelo přihrádky
// změní velikost přihrádky (cabinet.setSpaceSize) o rozdíl, celková kóta rozměr korpusu (cabinet.setCorpus).
import type { GridPath } from '../panel-grid/types.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import { cabinetEditorSection, EDITOR_SCALE, type CabinetEditorView } from './editor-view.ts';
import { cabinetAutoDims, type CabinetAutoDim } from './section-dims.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';
import { viewMap } from './user-dims.ts';

/** Přihrádka smí od kóty ležet nejvýš tolik (součet odchylek obou konců, mm) – čelo přesahuje světlost. */
const NEAR = 80;

function allOf(m: Model, c: Cabinet, view: CabinetEditorView): CabinetAutoDim[] {
  return cabinetAutoDims(
    m,
    c,
    effectiveFrame(m.sectionPresets, cabinetEditorSection(m, c, view)),
    EDITOR_SCALE,
  );
}

/** Automatické kóty pohledu editoru (u čela bez celkových – ty jsou kóty-políčka editoru). */
export function editorAutoDims(m: Model, c: Cabinet, view: CabinetEditorView): CabinetAutoDim[] {
  const all = allOf(m, c, view);
  return view === 'front' ? all.filter((d) => !d.key.includes(':celková-')) : all;
}

/** Klíče kót, které jde smazat: kóty čela a řezu editoru a už smazané. */
export function autoDimKeys(m: Model, c: Cabinet): Set<string> {
  const keys = [...allOf(m, c, 'front'), ...allOf(m, c, 'section')].map((d) => d.key);
  return new Set([...keys, ...(c.hiddenDims ?? [])]);
}

/** Nejkratší kóta, kterou jde přepsat (spára mezi čely, úzký úsek se nepřepisuje – Rozhodl Code). */
const MIN_EDIT = 50;

/** Délka kóty v celých mm. */
export const autoDimLength = (d: CabinetAutoDim) => Math.round(Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y));

/** Přihrádka (díl dělení ve směru `dir`), jejíž rozsah nejlépe sedí na úsek lo–hi (lokálně, mm). */
function spaceFor(c: Cabinet, dir: 'cols' | 'rows', lo: number, hi: number) {
  const lay = laidSpaces(c);
  const same = (a: GridPath, b: GridPath) => a.length === b.length && a.every((v, i) => v === b[i]);
  let best: { path: GridPath; size: number; score: number } | null = null;
  for (const n of [...lay.spaces, ...lay.splits]) {
    const parent = n.path.length ? lay.splits.find((s) => same(s.path, n.path.slice(0, -1))) : null;
    if (parent?.dir !== dir) continue;
    const [r0, r1] = dir === 'cols' ? [n.rect.x0, n.rect.x1] : [n.rect.z0, n.rect.z1];
    const score = Math.abs(r0 - lo) + Math.abs(r1 - hi);
    if (score <= NEAR && (!best || score < best.score)) best = { path: n.path, size: r1 - r0, score };
  }
  return best;
}

/** Příkaz, který udělá z kóty `key` délku `value` (mm); null = kótu nejde přepsat (sokl, spára, úchytka). */
// Čelo: rozdíl délky čela = rozdíl světlosti přihrádky (přesah čela přes desky se nemění).
export function autoDimEdit(
  m: Model,
  c: Cabinet,
  view: CabinetEditorView,
  key: string,
  value: number,
): { name: string; params: Record<string, unknown> } | null {
  const d = allOf(m, c, view).find((x) => x.key === key);
  if (!d || !c.corpus || !(value > 0) || autoDimLength(d) < MIN_EDIT) return null;
  const delta = value - autoDimLength(d);
  if (d.key.includes(':celková-')) {
    const field = d.vertical ? 'height' : view === 'front' ? 'width' : 'depth';
    return {
      name: 'cabinet.setCorpus',
      params: { cabinetId: c.id, [field]: Math.round(c.corpus[field] + delta) },
    };
  }
  if (view !== 'front' || d.key.includes(':úchytka-')) return null;
  const map = viewMap(m, c, 'front');
  const [p, q] = [map.from(d.a), map.from(d.b)];
  const [lo, hi] = d.vertical
    ? [Math.min(p.y, q.y), Math.max(p.y, q.y)]
    : [Math.min(p.x, q.x), Math.max(p.x, q.x)];
  const sp = spaceFor(c, d.vertical ? 'rows' : 'cols', lo, hi);
  if (!sp) return null;
  return {
    name: 'cabinet.setSpaceSize',
    params: { cabinetId: c.id, path: sp.path, size: Math.round(sp.size + delta) },
  };
}
