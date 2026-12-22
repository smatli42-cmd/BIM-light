// Značky z rozloženého DXF do modelu: blok účelu Značka na každý vybraný zdroj, kresba s perem, barvou a typem
// čáry u čáry. Volá ho příkaz dxf.import i náhled v dialogu (nad pracovní kopií modelu), takže se neliší.
import type { Block2D, BlockUnits } from '../../block/types.ts';
import type { DraftItem } from '../../drafting/types.ts';
import {
  directionOf,
  dxfKind,
  dxfSymbol,
  dxfUnits,
  isWhole,
  type DxfOptions,
  type DxfSymbol,
  type DxfUnit,
} from '../../dxf/symbols.ts';
import type { DxfDrawing, DxfSource, Skipped } from '../../dxf/types.ts';
import { hatchCopy, libraryHatch } from '../../hatch/registry.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { freeBlockName } from '../block/shared.ts';
import { symbolFields } from '../block/symbol-fields.ts';
import { draftLayer } from '../draft/shared.ts';
import { fail } from '../types.ts';

export interface DxfImportOptions extends DxfOptions {
  /** Jména bloků (`*Model_Space` = celý výkres); chybí = navržené. */
  readonly blocks?: readonly string[];
  readonly category?: Id;
  /** Název značky; jen při jedné značce. */
  readonly name?: string;
}

export interface DxfImportResult {
  readonly model: Model;
  readonly symbols: readonly (DxfSymbol & {
    readonly blockId: Id;
    readonly name: string;
    readonly created: Id[];
  })[];
  readonly units: DxfUnit;
  readonly kind: BlockUnits;
  readonly skipped: Skipped;
}

/** Vybrané zdroje; neznámý, prázdný nebo příliš velký = chyba s důvodem. */
function chosen(d: DxfDrawing, blocks: readonly string[]): DxfSource[] {
  if (!blocks.length) {
    const why = d.sources.find((s) => s.error)?.error;
    fail('invalid', why ? `Z DXF nejde nic načíst: ${why}` : 'V DXF není žádná kresba, kterou jde načíst');
  }
  return [...new Set(blocks)].map((name) => {
    const s = d.sources.find((x) => x.block.toLowerCase() === name.toLowerCase());
    if (!s) return fail('not-found', `Blok „${name}“ v DXF není (dxf.inspect)`);
    const label = isWhole(s.block) ? 'Výkres' : `Blok „${s.block}“`;
    if (s.error) fail('invalid', `${label} je na značku moc složitý: ${s.error}. Zjednoduš ho nebo rozděl.`);
    if (!s.items.length) fail('invalid', `${label} nemá kresbu, kterou jde načíst`);
    return s;
  });
}

function addSkipped(sum: Record<string, number>, s: Skipped) {
  for (const [k, n] of Object.entries(s)) sum[k] = (sum[k] ?? 0) + n;
}

/** Kresba značky jako položky bloku; šrafy z knihovny se zkopírují do projektu (základ 21). */
function withDrafts(m: Model, blockId: Id, sym: DxfSymbol, newId: () => Id): { model: Model; ids: Id[] } {
  const owner = { kind: 'block' as const, blockId };
  const annotationLayerId = draftLayer(m, owner);
  const drafts: Record<Id, DraftItem> = {};
  const hatches = { ...m.display.hatches };
  for (const { shape, look } of sym.drafts) {
    const id = newId();
    drafts[id] = { id, owner, shape, ...look, annotationLayerId, locked: false };
    const h = shape.kind === 'hatch' ? shape.hatchId : null;
    const lib = h && !hatches[h] ? libraryHatch(h) : undefined;
    if (h && lib) hatches[h] = hatchCopy(lib);
  }
  const model = { ...m, display: { ...m.display, hatches }, drafts: { ...m.drafts, ...drafts } };
  return { model, ids: Object.keys(drafts) };
}

function checkOptions(m: Model, o: DxfImportOptions, count: number) {
  if (count > 1 && (o.width !== undefined || o.height !== undefined))
    fail('invalid', 'Cílový rozměr jde zadat jen jedné značce – u více značek zadej poměr (factor)');
  if (count > 1 && o.name !== undefined)
    fail('invalid', 'Název jde zadat jen jedné značce – více značek má jména bloků');
  if (o.factor !== undefined && (o.width !== undefined || o.height !== undefined))
    fail('invalid', 'Zadej buď poměr (factor), nebo cílový rozměr (width / height)');
  for (const pen of [o.pen, ...(o.lineMap ?? []).map((r) => r.pen)])
    if (pen !== undefined && !m.display.penTable.pens.some((p) => p.pen === pen))
      fail('invalid', `Pero ${pen} neexistuje`);
}

/** Založí značky z vybraných zdrojů DXF. */
export function importDxf(
  model: Model,
  d: DxfDrawing,
  o: DxfImportOptions,
  newId: () => Id,
): DxfImportResult {
  const blocks = o.blocks ?? d.suggested;
  const sources = chosen(d, blocks);
  checkOptions(model, o, sources.length);
  const names = sources.map((s) => s.block);
  const units = o.units ?? dxfUnits(d, names).unit;
  const kind = o.kind ?? dxfKind(d, units, names);
  const skipped: Record<string, number> = {};
  let m = model;
  const symbols = sources.map((s) => {
    const wanted = o.name?.trim() || (isWhole(s.block) ? 'Import DXF' : s.block);
    const sym = dxfSymbol(s, { ...o, units, kind }, directionOf(s.block) ? s.block : wanted);
    if (!sym) return fail('invalid', `„${wanted}“: po výběru čar nezbylo nic k načtení`);
    addSkipped(skipped, s.skipped);
    const base: Block2D = {
      id: newId(),
      name: freeBlockName(m, wanted),
      purpose: 'symbol',
      units: kind,
      base: { x: 0, y: 0 },
    };
    const fields = symbolFields(m, base, {
      ...(o.category && { category: o.category }),
      ...(sym.direction && { direction: sym.direction }),
    });
    const got = withDrafts(
      { ...m, blocks: { ...m.blocks, [base.id]: { ...base, ...fields } } },
      base.id,
      sym,
      newId,
    );
    m = got.model;
    return { ...sym, blockId: base.id, name: base.name, created: [base.id, ...got.ids] };
  });
  return { model: m, symbols, units, kind, skipped };
}

/** „3DSOLID 10, IMAGE 2“; nic = prázdný text. */
export const skippedText = (s: Skipped): string =>
  Object.entries(s)
    .map(([k, n]) => `${k} ${n}`)
    .join(', ');
