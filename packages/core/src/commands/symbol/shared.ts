// Společné části příkazů značek 2D (návrh Značky 2D, kap. 12): vlastník, skupina anotací a kontrola bloku.
import type { Block2D } from '../../block/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { SymbolInstance, SymbolOwner } from '../../symbol/types.ts';
import { blockOf2D } from '../block/shared.ts';
import { draftLayer } from '../draft/shared.ts';
import { fail } from '../types.ts';
import { S, type JsonSchema } from '../schema.ts';

export const SYMBOL_OWNER_FIELDS: Record<string, JsonSchema> = {
  storeyId: { ...S.id, description: 'podlaží – značka v půdorysu (vidí ji každý půdorys podlaží)' },
  sectionId: { ...S.id, description: 'řez / pohled – značka jen v něm (x = po výkrese, y = výška z)' },
  sheetId: { ...S.id, description: 'výkres – značka na listu (mm papíru)' },
};

export interface SymbolOwnerParams {
  storeyId?: Id;
  sectionId?: Id;
  sheetId?: Id;
}

/** Vlastník značky (právě jedno z podlaží / řez / výkres); neexistující vlastník = chyba příkazu. */
export function symbolOwner(m: Model, p: SymbolOwnerParams): SymbolOwner {
  const given = [p.storeyId, p.sectionId, p.sheetId].filter(Boolean).length;
  if (given !== 1)
    fail('invalid-params', 'Zadej právě jedno z storeyId (půdorys), sectionId (řez), sheetId (výkres)');
  if (p.storeyId) {
    if (!m.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    return { kind: 'storey', storeyId: p.storeyId };
  }
  if (p.sectionId) {
    if (!m.sections[p.sectionId]) fail('not-found', `Řez ${p.sectionId} neexistuje`);
    return { kind: 'section', sectionId: p.sectionId };
  }
  const sheetId = p.sheetId ?? '';
  if (!m.sheets[sheetId]) fail('not-found', `Výkres ${sheetId} neexistuje`);
  return { kind: 'sheet', sheetId };
}

/** Blok, který jde vložit jako značku (účel Značka). */
export function symbolBlock(m: Model, id: Id): Block2D {
  const b = blockOf2D(m, id);
  if (b.purpose !== 'symbol') fail('invalid', `Blok „${b.name}“ není značka (účel ${b.purpose})`);
  return b;
}

/** Kategorie, jejichž značky jdou do skupiny anotací Štafáž (Projekt je skrývá, Rozhodl Code Z1). */
export const STAFFAGE_CATEGORIES: readonly Id[] = ['sc-staffage', 'sc-vegetation', 'sc-vehicles'];
export const STAFFAGE_LAYER = 'Štafáž';

/** Skupina anotací nového kusu: zadaná, u štafáže skupina Štafáž, jinak jako 2D kresba vlastníka. */
export function symbolLayer(m: Model, b: Block2D, owner: SymbolOwner, given?: Id): Id {
  if (given) {
    const l = m.display.layers[given];
    if (!l || l.kind !== 'annotation') fail('invalid', 'Skupina anotací neexistuje');
    return given;
  }
  if (b.category && STAFFAGE_CATEGORIES.includes(b.category)) {
    const l = Object.values(m.display.layers).find(
      (x) => x.kind === 'annotation' && x.name === STAFFAGE_LAYER,
    );
    if (l) return l.id;
  }
  return draftLayer(m, owner);
}

export const symbolOf = (m: Model, id: Id): SymbolInstance =>
  m.symbols?.[id] ?? fail('not-found', `Značka ${id} neexistuje`);

export const putSymbols = (m: Model, ss: readonly SymbolInstance[]): Model => ({
  ...m,
  symbols: { ...m.symbols, ...Object.fromEntries(ss.map((s) => [s.id, s])) },
});

/** Kolikrát je blok vložený jako značka. */
export const symbolUses = (m: Model, blockId: Id): number =>
  Object.values(m.symbols ?? {}).filter((s) => s.blockId === blockId).length;
