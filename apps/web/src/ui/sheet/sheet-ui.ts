// Stav okna výkresu, který čte i info box (revize rozhraní R5): vybraná kresba na papíře a otevřený editor
// razítka s volbami náhledu. Stav obrazovky, ne data projektu (bez příkazu jádra); drží se vedle Session.
import type { Id, SheetFormat } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { BlockInput } from './block-input.ts';

/** Otevřený editor razítka: z kterého výkresu, které razítko, názvy polí, náhled na listu, vstup plátna. */
export interface BlockUi {
  readonly sheetId: Id;
  /** Okno, ze kterého se editor otevřel (jako dřív stav okna: jinde se neukáže). */
  readonly window: number;
  readonly blockId: Id;
  names: boolean;
  preview: SheetFormat | null;
  input: BlockInput | null;
}

interface SheetUi {
  /** Vybraná kresba podle výkresu. */
  readonly drawing: Map<Id, string | null>;
  /** Výběr kresby z info boxu: plátno výkresu se tu přihlásí (SheetCanvas). */
  readonly pick: Map<Id, (id: string | null) => void>;
  block: BlockUi | null;
}

const states = new WeakMap<Session, SheetUi>();

function ui(s: Session): SheetUi {
  let st = states.get(s);
  if (!st) {
    st = { drawing: new Map(), pick: new Map(), block: null };
    states.set(s, st);
  }
  return st;
}

/** Vybraná kresba výkresu (null = nic). */
export const selectedDrawing = (s: Session, sheetId: Id): string | null => ui(s).drawing.get(sheetId) ?? null;

/** Plátno hlásí výběr kresby. */
export function noteDrawing(s: Session, sheetId: Id, id: string | null) {
  ui(s).drawing.set(sheetId, id);
  s.changed();
}

/** Plátno výkresu nabídne výběr kresby zvenku; vrátí odhlášení. */
export function offerPick(s: Session, sheetId: Id, pick: (id: string | null) => void): () => void {
  ui(s).pick.set(sheetId, pick);
  return () => {
    if (ui(s).pick.get(sheetId) === pick) ui(s).pick.delete(sheetId);
  };
}

/** Vybere kresbu na papíře (řádek „Kresby na výkrese“ v info boxu). */
export function pickDrawing(s: Session, sheetId: Id, id: string | null) {
  const pick = ui(s).pick.get(sheetId);
  if (pick) pick(id);
  else noteDrawing(s, sheetId, id);
}

/** Otevřený editor razítka (jen platný: razítko v projektu existuje). */
export function openBlock(s: Session): BlockUi | null {
  const b = ui(s).block;
  return b && s.model.titleBlocks[b.blockId] ? b : null;
}

/** Editor razítka ve výkresu `sheetId` v okně `index` (výchozí aktivní), nebo null. */
export const blockOn = (s: Session, sheetId: Id, index = s.active): Id | null => {
  const b = openBlock(s);
  return b?.sheetId === sheetId && b.window === index ? b.blockId : null;
};

/**
 * Okno přestalo ukazovat výkres (jiná záložka, zavřené okno): editor razítka a výběr kresby se zavřou
 * jako dřív s místním stavem okna.
 */
export function leaveSheet(s: Session, sheetId: Id, index: number) {
  const st = ui(s);
  const b = st.block;
  const had = st.drawing.delete(sheetId);
  if (b?.sheetId === sheetId && b.window === index) st.block = null;
  else if (!had) return;
  s.changed();
}

/** Otevře editor razítka; náhled = formát výkresu, ze kterého se otevřel (připomínka uživatele 2026-12-13). */
export function editBlock(s: Session, sheetId: Id, blockId: Id) {
  const format = s.model.sheets[sheetId]?.format ?? { key: 'A3', landscape: true };
  ui(s).block = { sheetId, window: s.active, blockId, names: false, preview: format, input: null };
  s.changed();
}

export function closeBlock(s: Session) {
  ui(s).block = null;
  s.changed();
}

/** Plátno editoru razítka předá svůj vstup; ten dostane volby editoru a přiblíží se na list. */
export function attachBlockInput(s: Session, input: BlockInput | null) {
  const b = ui(s).block;
  if (!b) return;
  b.input = input;
  if (!input) return;
  input.names = b.names;
  input.preview = b.preview;
  input.refit = true;
  s.changed();
}

/** *Ukázat názvy polí*. */
export function setBlockNames(s: Session, v: boolean) {
  const b = ui(s).block;
  if (!b) return;
  b.names = v;
  if (b.input) b.input.names = v;
  s.changed();
}

/** Náhled razítka na listu (V3b); po změně se plátno přiblíží na list. */
export function setBlockPreview(s: Session, f: SheetFormat | null) {
  const b = ui(s).block;
  if (!b) return;
  b.preview = f;
  if (b.input) {
    b.input.preview = f;
    b.input.refit = true;
  }
  s.changed();
}
