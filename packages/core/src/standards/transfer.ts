// Jádro převzetí nastavení (návrh šablon a pohledů 5; jeden mechanismus oběma směry – šablona → projekt i projekt
// → šablona): vybrané položky zdroje a jejich závislosti se sloučí do cíle společným mechanismem definic
// (clipboard/definitions.ts) podle režimu části. Prvky cíle se nikdy nezapisují; přepsání zachová id, takže
// pohledy i prvky dál odkazují na existující položky. Na konci se ověří, že nepřibylo porušení celistvosti.
import type { DefinitionUse } from '../clipboard/types.ts';
import { importDefinitions, type DefinitionImport } from '../clipboard/definitions.ts';
import { remapIds, sameContent } from '../clipboard/remap.ts';
import { refitTemplate } from '../commands/item/template-refit.ts';
import { fail } from '../commands/types.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { IntegrityIssue } from '../integrity/types.ts';
import { templateProfileIds } from '../item-template/profiles-used.ts';
import type { Model } from '../model/types.ts';
import { withoutIdleAssets } from './assets.ts';
import { packedDrawings, withDrawings, withoutDrawings } from './drawn.ts';
import { fingerprint, fingerprintKey } from './fingerprint.ts';
import {
  GLOBAL_ITEMS,
  globalItem,
  INFO_FIELDS_ITEM,
  JOIN_PRIORITIES,
  mergedJoinPriorities,
  PROJECT_INFO,
  type GlobalItem,
} from './globals.ts';
import { fieldPlan, fieldsUsed, fieldsWith, withFieldKeys } from './info-fields.ts';
import { withNewLast } from './order.ts';
import { packStandards } from './package.ts';
import { GLOBALS_PART, modeOfPart, partOf, partOfSlot, STANDARDS_SLOTS } from './parts.ts';
import type {
  CollisionMode,
  StandardsAction,
  StandardsItem,
  StandardsOptions,
  StandardsSkipped,
  StandardsState,
} from './types.ts';
import { usageCounts } from './usage.ts';

export interface TransferOptions extends StandardsOptions {
  /** Zdroj a cíl jsou projekt a jeho šablona (přejmenovaná položka se spáruje podle id). */
  readonly linked: boolean;
  /** Otisky z posledního převzetí (klíč část/id položky zdroje) – jen směr šablona → projekt. */
  readonly base?: Readonly<Record<string, string>> | undefined;
  /** Ověřit celistvost výsledku (náhled všech položek ji přeskakuje, přesný náhled a příkaz ne). */
  readonly check?: boolean;
}

export interface Transfer {
  readonly model: Model;
  readonly items: readonly StandardsItem[];
  readonly skipped: readonly StandardsSkipped[];
  /** Otisky cíle po převzetí: klíč část/id položky zdroje → otisk položky v cíli (jen převzaté a shodné). */
  readonly prints: Readonly<Record<string, string>>;
  readonly uses: readonly DefinitionUse[];
  /** Kolik prvků cíle se dotkne přepsání (bez opakování). */
  readonly elementsChanged: number;
}

/** Stav položky zdroje proti cíli; `base` = otisk z posledního převzetí ze šablony. */
export function stateOf(theirs: string, ours: string | undefined, base: string | undefined): StandardsState {
  if (ours === undefined) return base === undefined ? 'new' : 'removed';
  if (theirs === ours) return 'same';
  if (base === undefined) return 'differs';
  if (theirs === base) return 'project-changed';
  return ours === base ? 'template-changed' : 'both-changed';
}

const issueKey = (i: IntegrityIssue) =>
  `${i.kind}|${i.part}|${i.id}|${i.field}|${i.target?.part ?? ''}/${i.target?.id ?? ''}`;

/** Převzetí nesmí přidat porušení celistvosti (odkaz do prázdna, zdvojené id); jinak se celé odmítne. */
function guard(before: Model, after: Model): void {
  const known = new Set(checkIntegrity(before, { errorsOnly: true }).map(issueKey));
  const bad = checkIntegrity(after, { errorsOnly: true }).find((i) => !known.has(issueKey(i)));
  if (bad) fail('invalid', `Nastavení nejde převzít, porušilo by celistvost modelu: ${bad.message}`);
}

interface GlobalStep {
  readonly model: Model;
  readonly item: StandardsItem;
  readonly print: string;
}

/** Jedno obecné nastavení: převezme se celé (režimy shody názvů se ho netýkají). */
function applyGlobal(m: Model, g: GlobalItem, value: unknown, base: string | undefined): GlobalStep {
  const current = g.get(m);
  // Rozhoduje výsledek: zdroj bez údajů kanceláře projekt nemění, vlastní pole tu může mít jiný klíč.
  const next = g.set(m, value);
  const same = next === m || sameContent(g.get(next), current);
  const theirs = fingerprint(value);
  const item: StandardsItem = {
    part: GLOBALS_PART,
    id: g.key,
    name: g.label,
    action: same ? 'same' : 'overwrite',
    state: same ? 'same' : stateOf(theirs, fingerprint(current), base),
    as: g.label,
    targetId: g.key,
    dependency: false,
  };
  return { model: same ? m : next, item, print: theirs };
}

/** Průběh převzetí obecných nastavení: co se stalo a mapa id úrovní priorit a podlaží zdroj → cíl. */
interface GlobalRun {
  readonly source: Model;
  readonly o: TransferOptions;
  readonly newId: IdGenerator;
  readonly steps: GlobalStep[];
  readonly seed: Map<Id, Id>;
}

function step(m: Model, g: GlobalItem, value: unknown, run: GlobalRun): Model {
  const s = applyGlobal(m, g, value, run.o.base?.[fingerprintKey(GLOBALS_PART, g.key)]);
  run.steps.push(s);
  return s.model;
}

/**
 * Nastavení, která musí být v cíli dřív než definice. Priority spojování: úrovně se slučují podle názvu, takže
 * materiály dostanou mapu id úrovní zdroj → cíl (stejné id může v projektu patřit přejmenované, tedy jiné
 * úrovni). Údaje kanceláře: na jejich vlastní pole odkazují razítka.
 */
const EARLIER = new Set([JOIN_PRIORITIES, PROJECT_INFO]);

function earlyGlobal(m: Model, g: GlobalItem, run: GlobalRun): Model {
  if (g.key !== JOIN_PRIORITIES) return step(m, g, g.get(run.source), run);
  const merged = mergedJoinPriorities(m.joinPriorities, run.source.joinPriorities, run.newId);
  for (const [from, to] of merged.map) run.seed.set(from, to);
  return step(m, g, merged.value, run);
}

/** Vlastní pole informací o projektu: vybraná všechna, jinak jen ta, která potřebují převzatá razítka. */
function withFields(
  m: Model,
  picked: boolean,
  plan: ReturnType<typeof fieldPlan>,
  r: DefinitionImport,
  run: GlobalRun,
): Model {
  const taken = r.uses.filter((u) => u.part === 'titleBlocks' && u.action !== 'skip');
  const wanted = picked ? [...plan.values()] : fieldsUsed(m, new Set(taken.map((u) => u.targetId)), plan);
  const g = globalItem(INFO_FIELDS_ITEM);
  if (!wanted.length || !g) return m;
  const out = step(m, g, fieldsWith(m, wanted), run);
  const last = run.steps.at(-1) as GlobalStep;
  if (picked) return out;
  // Závislost razítka: do zprávy jen když nějaké pole přibylo.
  run.steps.pop();
  if (last.item.action !== 'same') run.steps.push({ ...last, item: { ...last.item, dependency: true } });
  return out;
}

/** Přepsaná šablona předmětu i šablona s přepsaným profilem přepočítá své typy a kusy jako itemTemplate.update (PS8). */
function refitOverwritten(before: Model, m: Model, uses: readonly DefinitionUse[]): Model {
  let out = m;
  const over = (part: DefinitionUse['part']) =>
    new Set(uses.flatMap((u) => (u.part === part && u.action === 'overwrite' ? [u.targetId] : [])));
  const [templates, profiles] = [over('itemTemplates'), over('profiles')];
  for (const t of Object.values(m.itemTemplates))
    if (templates.has(t.id) || templateProfileIds(t).some((id) => profiles.has(id)))
      out = refitTemplate(before, out, t).model;
  return out;
}

const actionOf = (u: DefinitionUse): StandardsAction =>
  u.action === 'reuse' ? (u.theirs === u.ours ? 'same' : 'skip') : u.action;

/** Položky zprávy z přenosu definic, s počtem prvků a pohledů, kterých se dotkne změna položky cíle. */
function itemsOf(
  before: Model,
  uses: readonly DefinitionUse[],
  picked: ReadonlySet<string>,
  base: TransferOptions['base'],
): { items: StandardsItem[]; elementsChanged: number } {
  const differing = uses.filter((u) => u.ours !== undefined && u.ours !== u.theirs);
  const usage = usageCounts(before, new Map(differing.map((u) => [u.targetId, u.part])));
  const over = uses.filter((u) => u.action === 'overwrite' && u.ours !== u.theirs);
  const touched = new Set(over.flatMap((u) => usage.get(u.targetId)?.users ?? []));
  const items = uses.map((u): StandardsItem => {
    const used = u.ours !== undefined && u.ours !== u.theirs ? usage.get(u.targetId) : undefined;
    return {
      part: partOfSlot(u.part).key,
      id: u.sourceId,
      name: u.name,
      action: actionOf(u),
      state: stateOf(u.theirs ?? '', u.ours, base?.[fingerprintKey(u.part, u.sourceId)]),
      as: u.as,
      targetId: u.targetId,
      dependency: !picked.has(`${u.part}/${u.sourceId}`),
      ...(used?.elements ? { elements: used.elements } : {}),
      ...(used?.views ? { views: used.views } : {}),
      ...(used?.sheets ? { sheets: used.sheets } : {}),
    };
  });
  return { items, elementsChanged: touched.size };
}

/** Sloučí vybrané položky modelu `source` do `target`; nic jiného v cíli nemění. */
export function transferStandards(
  target: Model,
  source: Model,
  o: TransferOptions,
  newId: IdGenerator,
): Transfer {
  const pkg = packStandards(source, target, o.parts);
  for (const key of Object.keys(o.modes ?? {}))
    if (!partOf(key)) fail('invalid-params', `Neznámá část nastavení „${key}“`);
  const modeOf = (slot: string): CollisionMode => modeOfPart(partOfSlot(slot), o);
  const run: GlobalRun = { source, o, newId, steps: [], seed: new Map<Id, Id>(pkg.storeys) };
  const globals = GLOBAL_ITEMS.filter((g) => pkg.globals.includes(g.key));
  const before = globals.reduce((m, g) => (EARLIER.has(g.key) ? earlyGlobal(m, g, run) : m), target);
  const plan = fieldPlan(before, source);
  const packed = withDrawings(before);
  // Položka, která jde jen s vybranou, nepřepíše to, co si projekt od posledního převzetí změnil sám, ani jeho
  // vlastní položku stejného názvu, která ze šablony nepochází (nemá otisk).
  const keepOwn = (slot: string, id: Id, ours: string) =>
    !!o.base && ours !== o.base[fingerprintKey(slot, id)] && !pkg.picked.has(`${slot}/${id}`);
  const imported = importDefinitions(packed, packedDrawings(withFieldKeys(pkg.model, plan)), newId, {
    slots: STANDARDS_SLOTS,
    mode: modeOf,
    seed: run.seed,
    keepIds: true,
    strictNames: true,
    linked: o.linked,
    fingerprint,
    keepOwn,
  });
  const r = withoutIdleAssets(imported, pkg.picked);
  const drawn = withoutDrawings(withNewLast(r.model, target, r.added), before, packed, newId);
  let m = refitOverwritten(before, drawn, r.uses);
  m = withFields(m, pkg.globals.includes(INFO_FIELDS_ITEM), plan, r, run);
  // Ostatní obecná nastavení až po definicích: efekty v nich odkazují šrafy už s id cíle.
  const ids = { exact: new Map<Id, Id>([...r.map].filter(([a, b]) => a !== b)), inner: new Map<Id, Id>() };
  for (const g of globals.filter((x) => !EARLIER.has(x.key) && x.key !== INFO_FIELDS_ITEM))
    m = step(m, g, remapIds(g.get(source), ids), run);
  if (o.check !== false) guard(target, m);
  const defs = itemsOf(target, r.uses, pkg.picked, o.base);
  const items = [...defs.items, ...run.steps.map((s) => s.item)];
  const prints: Record<string, string> = {};
  for (const u of r.uses)
    if (actionOf(u) !== 'skip' && u.theirs) prints[fingerprintKey(u.part, u.sourceId)] = u.theirs;
  for (const s of run.steps) prints[fingerprintKey(GLOBALS_PART, s.item.id)] = s.print;
  return {
    model: m,
    items,
    skipped: pkg.skipped,
    prints,
    uses: r.uses,
    elementsChanged: defs.elementsChanged,
  };
}
