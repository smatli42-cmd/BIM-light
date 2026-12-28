// Bloky 2D a vlastní razítka mezi projekty: jejich kresba leží v modelu vedle ostatní 2D kresby, ale patří
// k definici. Pro porovnání a přenos definic (definitions.ts) se proto vloží do záznamu bloku – stejný název
// s jinou kresbou je jiný obsah – a u přidaných bloků se zase rozloží s novými id (revize 2026-12-24, RD-5).
import {
  definitionDrafts,
  draftDefinition,
  DRAWN_PARTS,
  type DrawnPart,
} from '../drafting/definition-draft.ts';
import type { DraftItem, DraftOwner } from '../drafting/types.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { importDefinitions, type DefinitionImport } from './definitions.ts';
import { remapIds, sameContent } from './remap.ts';

type Folded = { readonly id: Id; readonly drawing?: readonly Omit<DraftItem, 'id' | 'owner'>[] };
type Recs = Readonly<Record<Id, Folded>>;

const mark = (i: number) => `kresba:${i}`;
const remap = <T>(v: T, pairs: readonly (readonly [Id, Id])[]): T =>
  remapIds(v, { exact: new Map(pairs), inner: new Map() });

/** Balíček doplněný o kresbu bloků a razítek, které nese, a o kategorie značek. */
export function withDefinitionDrafts(source: Model, m: Model): Model {
  const missing = Object.entries(definitionDrafts(source, m)).filter(([id]) => !m.drafts[id]);
  const categories = Object.values(m.blocks ?? {}).flatMap((b) => {
    const c = b.category ? source.symbolCategories?.[b.category] : undefined;
    return c && !m.symbolCategories?.[c.id] ? [[c.id, c] as const] : [];
  });
  if (!missing.length && !categories.length) return m;
  return {
    ...m,
    drafts: { ...m.drafts, ...Object.fromEntries(missing) },
    symbolCategories: { ...m.symbolCategories, ...Object.fromEntries(categories) },
  };
}

/** Model, ve kterém blok a razítko nesou svou kresbu v záznamu (odkazy kót na kresbu = pořadí kresby). */
export function folded(m: Model): Model {
  const byDef = new Map<string, DraftItem[]>();
  for (const d of Object.values(definitionDrafts(m))) {
    const def = draftDefinition(d) as { part: DrawnPart; id: Id };
    const key = `${def.part}/${def.id}`;
    byDef.set(key, [...(byDef.get(key) ?? []), d]);
  }
  const fold = (part: DrawnPart, rec: Folded): Folded => {
    const drafts = byDef.get(`${part}/${rec.id}`);
    if (!drafts) return rec;
    const drawing = drafts.map(({ id: _i, owner: _o, ...rest }) => rest);
    return remap(
      { ...rec, drawing },
      drafts.map((d, i) => [d.id, mark(i)] as const),
    );
  };
  const parts = DRAWN_PARTS.map((part) => [
    part,
    Object.fromEntries(Object.entries((m[part] ?? {}) as Recs).map(([id, r]) => [id, fold(part, r)])),
  ]);
  return { ...m, ...Object.fromEntries(parts) } as Model;
}

/**
 * Opak `folded` po přenosu: bloky cíle beze změny, přidaným a přepsaným se kresba založí s novými id. `kept` =
 * cíl před přenosem ve tvaru `folded` (podle něj se pozná, co se nezměnilo).
 */
export function unfolded(m: Model, target: Model, newId: IdGenerator, kept: Model): Model {
  // Kresba přepsaného bloku zmizí, nahradí ji kresba ze záznamu.
  const stays = (d: DraftItem): boolean => {
    const def = draftDefinition(d);
    const old = def && (target[def.part] as Recs | undefined)?.[def.id];
    return !def || !old || (m[def.part] as Recs)[def.id] === (kept[def.part] as Recs)[def.id];
  };
  const left = Object.entries(m.drafts).filter(([, d]) => stays(d));
  const drawn: [Id, DraftItem][] = [];
  const unfold = (part: DrawnPart, rec: Folded): Folded => {
    const old = (target[part] as Recs | undefined)?.[rec.id];
    if (old && rec === (kept[part] as Recs)[rec.id]) return old;
    const { drawing = [], ...rest } = rec;
    const ids = drawing.map(() => newId());
    const pairs = ids.map((id, i) => [mark(i), id] as const);
    const owner: DraftOwner =
      part === 'blocks' ? { kind: 'block', blockId: rec.id } : { kind: 'titleBlock', titleBlockId: rec.id };
    // Odkazy 2D kót na čáry téže kresby dostanou nová id stejně jako kóty bloku v záznamu.
    const own = remap(drawing, pairs);
    own.forEach((d, i) => drawn.push([ids[i] as Id, { ...d, id: ids[i] as Id, owner }]));
    const next = remap(rest, pairs);
    // Změnila se jen kresba: záznam zůstane týž.
    return old && sameContent(old, next) ? old : next;
  };
  const parts = DRAWN_PARTS.map((part) => [
    part,
    Object.fromEntries(Object.entries((m[part] ?? {}) as Recs).map(([id, r]) => [id, unfold(part, r)])),
  ]);
  const same = !drawn.length && left.length === Object.keys(m.drafts).length;
  const drafts = same ? m.drafts : Object.fromEntries([...left, ...drawn]);
  return { ...m, ...Object.fromEntries(parts), drafts } as Model;
}

/** Balíček bez kresby definic (jen prvky): tu přenesly definice. */
export function withoutDefinitionDrafts(m: Model): Model {
  const own = definitionDrafts(m);
  const drafts = Object.fromEntries(Object.entries(m.drafts).filter(([id]) => !own[id]));
  return { ...m, drafts };
}

/** Definice balíčku schránky v cíli (`importDefinitions`) i s kresbou bloků a razítek. */
export function importPackage(target: Model, pkg: Model, newId: IdGenerator): DefinitionImport {
  const kept = folded(target);
  const r = importDefinitions(kept, folded(pkg), newId);
  return { ...r, model: unfolded(r.model, target, newId, kept) };
}
