// Klávesy okna Editoru 2D (ED2): příkazový řádek (písmena → zkratka, Enter / mezerník spustí, prázdný
// zopakuje), volby a čísla aktivního nástroje mají přednost (AutoCAD: výzva čeká na volbu), F-klávesy,
// Ctrl+Z / Ctrl+Y, Delete, šipky a zámek jako na výkrese.
import { escapeSelection } from '../escape.ts';
import { fKey } from '../../session/fkeys.ts';
import { arrowDir, lockKey, nudgeDrafts, nudgeStep, NUDGE_SMALL } from '../../ui/sheet/nudge.ts';
import type { AliasTarget } from './aliases.ts';
import { osnapAlias } from '@bim-light/core';
import { osnapLabel, osnapOnce } from '../../session/osnap.ts';
import type { Editor2DInput } from './host.ts';

/** Spustí cíl zkratky (nástroj plochy nebo akci okna). */
export function runTarget(h: Editor2DInput, t: AliasTarget) {
  h.dims.picks = [];
  if (t.kind === 'tool') {
    h.mode = 'draft';
    h.s.setTool(t.tool);
    return;
  }
  const s = h.s;
  const act: Record<typeof t.action, () => void> = {
    base: () => ((h.mode = 'base'), s.setTool('select')),
    dim: () => ((h.mode = 'dim'), s.setTool('select')),
    erase: () => eraseSelection(h),
    undo: () => s.undo(),
    redo: () => s.redo(),
    fit: () => h.fit(),
    select: () => ((h.mode = 'draft'), s.setTool('select')),
  };
  act[t.action]();
}

/** Vybraná kresba bloku. */
function mine(h: Editor2DInput): string[] {
  const own = new Set(h.draft.items().map((d) => d.id));
  return h.s.selection.drafts.filter((id) => own.has(id));
}

function eraseSelection(h: Editor2DInput): boolean {
  if (h.dims.remove()) return true;
  const ids = mine(h);
  if (!ids.length) return false;
  h.s.run('selection.delete', { draftIds: ids });
  h.s.selection.only('draftIds', []);
  return true;
}

/** Enter / mezerník na příkazovém řádku: bod vložení „x;y“, zkratka, nebo zopakování posledního příkazu. */
function submit(h: Editor2DInput): boolean {
  if (h.mode === 'base' && h.line.buffer.trim()) {
    const p = parsePoint(h.line.buffer);
    h.line.clear();
    if (!p) return (h.s.toast('Bod vložení piš jako x;y (např. 0;0)', 'bad'), true);
    h.line.log(`Bod vložení ${p.x};${p.y}`);
    return (h.setBase(p), true);
  }
  if (osnapOverride(h)) return true;
  const r = h.line.submit();
  if (r.kind === 'run') runTarget(h, r.target);
  if (r.kind === 'unknown') h.s.toast(`Neznámý příkaz ${r.text.toUpperCase()}`, 'bad');
  return r.kind !== 'none';
}

/**
 * Jednorázový úchop (AutoCAD: END, MID… napsané, když nástroj čeká na bod; standard 2.19): platí jen pro
 * příští bod. Bez nástroje zkratka spustí příkaz (TAN = tečna ke dvěma kružnicím).
 */
function osnapOverride(h: Editor2DInput): boolean {
  const mode = h.mode === 'draft' && h.s.tool.id !== 'select' ? osnapAlias(h.line.buffer) : null;
  if (!mode) return false;
  h.line.log(`${h.line.buffer.trim().toUpperCase()} → jen ${osnapLabel(mode)} pro příští bod`);
  h.line.clear();
  osnapOnce(h.s, mode);
  h.s.changed();
  return true;
}

/** „x;y“ nebo „x y“ (desetinná čárka i tečka); null = nečitelné. */
export function parsePoint(text: string): { x: number; y: number } | null {
  const parts = text.trim().split(/\s*[;\s]\s*/);
  if (parts.length !== 2) return null;
  const [x, y] = parts.map((t) => Number(t.replace(',', '.')));
  return x !== undefined && y !== undefined && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

/** Psaní do příkazového řádku; true = zpracováno. */
function lineKey(h: Editor2DInput, e: KeyboardEvent): boolean {
  const l = h.line;
  if (e.key === 'Backspace') return l.back();
  if (e.key === 'Escape') return l.clear();
  if (e.key === 'Enter' || (e.key === ' ' && h.mode !== 'base')) return submit(h);
  const typing = l.buffer !== '' || /^[a-z]$/i.test(e.key) || (h.mode === 'base' && /^[-\d]$/.test(e.key));
  if (e.key.length === 1 && typing && !e.ctrlKey && !e.metaKey && !e.altKey) return (l.type(e.key), true);
  return false;
}

/** Klávesy okna; true = zpracováno. */
export function editorKey(h: Editor2DInput, e: KeyboardEvent): boolean {
  const s = h.s;
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && /^[zy]$/i.test(e.key)) {
    if (e.key.toLowerCase() === 'z' && !e.shiftKey) s.undo();
    else s.redo();
    return true;
  }
  if (!ctrl && !e.altKey && fKey(s, e.key)) return true;
  const k = { key: e.key, shift: e.shiftKey, ctrl, alt: e.altKey };
  if (h.line.buffer === '' && h.mode === 'draft' && h.draft.key(k)) return true;
  if (h.line.buffer === '' && e.key === 'Escape') return escape(h);
  if (h.line.buffer === '' && e.key === 'Enter' && h.editDim()) return true;
  if (h.line.buffer === '' && (e.key === 'Delete' || (e.key === 'Backspace' && h.mode === 'draft')))
    return eraseSelection(h);
  if (h.line.buffer === '' && h.mode === 'dim' && e.key === 'Backspace') return (h.dims.back(), true);
  if (lineKey(h, e)) return true;
  const ids = mine(h);
  if (lockKey(s, ids, e.key, e.shiftKey, ctrl)) return true;
  const dir = arrowDir(e.key);
  if (dir && ids.length) return (nudgeDrafts(s, ids, dir, e.shiftKey ? nudgeStep() : NUDGE_SMALL), true);
  return false;
}

/** Esc vrací krok: kóta → bod vložení → nástroj → Výběr → zrušit výběr (standard 2.15). */
function escape(h: Editor2DInput): boolean {
  if (h.mode === 'dim') return (h.dims.escape() || (h.mode = 'draft'), true);
  if (h.mode === 'base') return ((h.mode = 'draft'), true);
  if (h.s.tool.id !== 'select') return (h.s.setTool('select'), true);
  return escapeSelection(h.s, () => h.dims.unselect());
}
