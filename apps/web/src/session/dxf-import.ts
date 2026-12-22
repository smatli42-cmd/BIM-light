// Rozdělaný import DXF (návrh Značky 2D 9.1, 9.3; Z4, ?flags=znacky-dxf): přečtený soubor a volby dialogu. Do
// modelu nepatří – zapíše ho až příkaz dxf.import (jeden krok Zpět). Náhled staví tatáž funkce jádra.
import {
  decodeDxf,
  dxfKind,
  dxfUnits,
  importDxf,
  isWhole,
  readDxf,
  UKAZKA_DXF,
  type BlockUnits,
  type DxfBase,
  type DxfDrawing,
  type DxfImportOptions,
  type DxfLineRule,
  type DxfUnit,
  type Id,
  type Model,
} from '@bim-light/core';
import { openDxfFile } from '../platform/dxf-file.ts';
import { setLibraryUi } from './library-state.ts';
import type { Session } from './session.ts';

export interface DxfImportUi {
  readonly file: string;
  readonly content: string;
  readonly drawing: DxfDrawing;
  readonly blocks: readonly string[];
  /** Blok ve velkém náhledu. */
  readonly active: string;
  readonly units: DxfUnit;
  readonly kind: BlockUnits;
  /** null = výchozí (Vlastní). */
  readonly category: Id | null;
  /** null = automaticky (počátek, u vzdálené kresby pata / střed). */
  readonly base: DxfBase | null;
  readonly factor: number;
  /** Cílový rozměr (jen jedna značka); null = podle poměru. */
  readonly width: number | null;
  readonly height: number | null;
  /** Zámek poměru stran. */
  readonly keepRatio: boolean;
  readonly colors: 'source' | 'black';
  readonly pen: number | null;
  readonly lineMap: readonly DxfLineRule[];
  /** Název jediné značky; null = výchozí (blok má svůj, celý výkres podle souboru). */
  readonly name: string | null;
}

const states = new WeakMap<Session, DxfImportUi>();
export const dxfImportUi = (s: Session): DxfImportUi | undefined => states.get(s);

export function setDxfImport(s: Session, patch: Partial<DxfImportUi>) {
  const old = states.get(s);
  if (!old) return;
  // Rozměr a název patří jedné značce: s jiným výběrem bloků neplatí.
  const reset = patch.blocks && { width: null, height: null, name: null };
  states.set(s, { ...old, ...reset, ...patch });
  s.changed();
}

export function closeDxfImport(s: Session) {
  states.delete(s);
  s.changed();
}

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

function open(s: Session, file: string, content: string) {
  const drawing = readDxf(content);
  const first = drawing.suggested[0];
  if (!first) {
    const error = drawing.sources.find((x) => x.error)?.error;
    s.toast(
      `${file}: ${error ? `nejde načíst – ${error}` : 'není v něm žádná kresba, kterou jde načíst'}.`,
      'bad',
    );
    return;
  }
  const units = dxfUnits(drawing).unit;
  states.set(s, {
    file,
    content,
    drawing,
    blocks: drawing.suggested,
    active: first,
    units,
    kind: dxfKind(drawing, units),
    category: null,
    base: null,
    factor: 1,
    width: null,
    height: null,
    keepRatio: true,
    colors: 'source',
    pen: null,
    lineMap: [],
    name: null,
  });
  s.changed();
}

/** Vybere soubor a otevře dialog; nečitelný soubor = hláška s důvodem. */
export async function pickDxf(s: Session) {
  try {
    const f = await openDxfFile();
    if (f) open(s, f.name, decodeDxf(f.bytes));
  } catch (e) {
    s.toast(why(e), 'bad');
  }
}

/** Je otevřená ukázka importu (?ukazka=znacky-dxf)? */
export const hasDxfSample = () => new URLSearchParams(location.search).get('ukazka') === 'znacky-dxf';
export const openDxfSample = (s: Session) => open(s, 'Zkušební soubor.dxf', UKAZKA_DXF);

/** Název jediné značky: zadaný, jinak jméno bloku; celý výkres podle souboru. */
export function dxfName(ui: DxfImportUi): string {
  const block = ui.blocks[0] ?? '';
  return ui.name ?? (isWhole(block) ? ui.file.replace(/\.[^.]*$/, '') : block);
}

/** Volby dialogu jako parametry příkazu; `blocks` = jiný výběr (náhled jednoho bloku). */
export function dxfOptions(ui: DxfImportUi, blocks: readonly string[] = ui.blocks): DxfImportOptions {
  const single = ui.blocks.length === 1 && blocks.length === 1 && blocks[0] === ui.blocks[0];
  const name = dxfName(ui).trim();
  const sized = single && (ui.width !== null || ui.height !== null);
  return {
    blocks,
    units: ui.units,
    kind: ui.kind,
    ...(ui.category && { category: ui.category }),
    ...(ui.base && { base: ui.base }),
    ...(!sized && ui.factor !== 1 && { factor: ui.factor }),
    ...(sized && ui.width !== null && { width: ui.width }),
    ...(sized && ui.height !== null && { height: ui.height }),
    colors: ui.colors,
    ...(ui.pen !== null && { pen: ui.pen }),
    ...(ui.lineMap.length > 0 && { lineMap: ui.lineMap }),
    ...(single && name && { name }),
  };
}

export type DxfPreview =
  | {
      readonly ok: true;
      readonly model: Model;
      readonly blockId: Id;
      readonly width: number;
      readonly height: number;
    }
  | { readonly ok: false; readonly error: string };

/** Náhled jednoho bloku: stejný převod jako příkaz, nad prázdnou kopií modelu. */
export function dxfPreview(m: Model, d: DxfDrawing, o: DxfImportOptions): DxfPreview {
  let n = 0;
  try {
    const r = importDxf({ ...m, blocks: {}, drafts: {}, symbols: {} }, d, o, () => `dxf-${n++}`);
    const x = r.symbols[0];
    if (!x) return { ok: false, error: 'nic k načtení' };
    return { ok: true, model: r.model, blockId: x.blockId, width: x.width, height: x.height };
  } catch (e) {
    return { ok: false, error: why(e) };
  }
}

/** Importovat: jeden příkaz; okno Knihovna pak ukáže kategorii s novými značkami. */
export function runDxfImport(s: Session) {
  const ui = states.get(s);
  if (!ui) return;
  const r = s.run('dxf.import', { content: ui.content, ...dxfOptions(ui) });
  if (!r.ok) return;
  const category = s.model.blocks[r.created[0] ?? '']?.category ?? null;
  setLibraryUi(s, { tab: 'symbols', kind: ui.kind, category, query: '' });
  closeDxfImport(s);
}
