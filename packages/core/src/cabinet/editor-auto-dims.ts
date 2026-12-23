// Automatické kóty v editoru skříně (připomínka uživatele – kóty 5; rozhodnutí uživatele 2026-12-11 – 5 jen
// hlavní kóty): kóty pohledu editoru a co znamená přepsat jejich číslo – celková kóta = rozměr korpusu.
import type { Model } from '../model/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import { cabinetEditorSection, EDITOR_SCALE, type CabinetEditorView } from './editor-view.ts';
import { cabinetAutoDims, type CabinetAutoDim } from './section-dims.ts';
import type { Cabinet } from './types.ts';

function allOf(m: Model, c: Cabinet, view: CabinetEditorView): CabinetAutoDim[] {
  return cabinetAutoDims(
    m,
    c,
    effectiveFrame(m.sectionPresets, cabinetEditorSection(m, c, view)),
    EDITOR_SCALE,
  );
}

/**
 * Automatické kóty pohledu editoru (rozhodnutí uživatele 2026-12-11 – 5: jen hlavní kóty): čelo nemá žádné
 * (celková šířka a výška jsou kóty-políčka editoru), řez jen celkovou hloubku.
 */
export function editorAutoDims(m: Model, c: Cabinet, view: CabinetEditorView): CabinetAutoDim[] {
  return view === 'front' ? [] : allOf(m, c, view).filter((d) => d.key.includes(':celková-š'));
}

/** Klíče kót, které jde smazat: kóty čela a řezu editoru a už smazané. */
export function autoDimKeys(m: Model, c: Cabinet): Set<string> {
  const keys = [...allOf(m, c, 'front'), ...allOf(m, c, 'section')].map((d) => d.key);
  return new Set([...keys, ...(c.hiddenDims ?? [])]);
}

/** Nejkratší kóta, kterou jde přepsat (spára mezi čely, úzký úsek se nepřepisuje – Rozhodl Code). */
const MIN_EDIT = 50;

const exactLength = (d: CabinetAutoDim) => Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y);

/** Délka kóty v celých mm. */
export const autoDimLength = (d: CabinetAutoDim) => Math.round(exactLength(d));

/** Příkaz, který udělá z kóty `key` délku `value` (mm); null = kótu nejde přepsat. Kóty jsou jen celkové. */
export function autoDimEdit(
  m: Model,
  c: Cabinet,
  view: CabinetEditorView,
  key: string,
  value: number,
): { name: string; params: Record<string, unknown> } | null {
  const d = allOf(m, c, view).find((x) => x.key === key);
  if (!d || !c.corpus || !(value > 0) || autoDimLength(d) < MIN_EDIT) return null;
  const field = d.vertical ? 'height' : view === 'front' ? 'width' : 'depth';
  const delta = value - exactLength(d);
  return {
    name: 'cabinet.setCorpus',
    params: { cabinetId: c.id, [field]: Number((c.corpus[field] + delta).toFixed(3)) },
  };
}
