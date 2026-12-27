// Jádro převzetí nastavení (návrh šablon a pohledů 5; jeden mechanismus oběma směry – šablona → projekt i projekt
// → šablona): vybrané položky zdroje a jejich závislosti se sloučí do cíle společným mechanismem definic
// (clipboard/definitions.ts) podle režimu části. Prvky cíle se nikdy nezapisují; přepsání zachová id, takže
// pohledy i prvky dál odkazují na existující položky. Na konci se ověří, že nepřibylo porušení celistvosti.
import type { DefinitionUse } from '../clipboard/types.ts';
import { importDefinitions } from '../clipboard/definitions.ts';
import { remapIds, sameContent } from '../clipboard/remap.ts';
import { refitTemplate } from '../commands/item/template-refit.ts';
import { fail } from '../commands/types.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { IntegrityIssue } from '../integrity/types.ts';
import { templateProfileIds } from '../item-template/profiles-used.ts';
import type { Model } from '../model/types.ts';
import { withAssets, withoutIdle } from './assets.ts';
import { fingerprint, fingerprintKey } from './fingerprint.ts';
import { GLOBAL_ITEMS, JOIN_PRIORITIES, mergedJoinPriorities, type GlobalItem } from './globals.ts';
import { packStandards } from './package.ts';
import { GLOBALS_PART, partOf, partOfSlot, STANDARDS_SLOTS } from './parts.ts';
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

/** Nové styly jdou v přepínači sad na konec, v pořadí převzetí (pořadí patří projektu). */
function withStyleOrder(m: Model, before: Model, added: readonly Id[]): Model {
  const fresh = added.filter((id) => m.display.styles[id]);
  if (!fresh.length) return m;
  let next = Math.max(-1, ...Object.values(before.display.styles).map((s) => s.order ?? -1)) + 1;
  const styles = { ...m.display.styles };
  for (const id of fresh) styles[id] = { ...(styles[id] as (typeof styles)[Id]), order: next++ };
  return { ...m, display: { ...m.display, styles } };
}

interface GlobalStep {
  readonly model: Model;
  readonly item: StandardsItem;
  readonly print: string;
}

/** Jedno obecné nastavení: převezme se celé (režimy shody názvů se ho netýkají). */
function applyGlobal(m: Model, g: GlobalItem, value: unknown, base: string | undefined): GlobalStep {
  const current = g.get(m);
  const same = sameContent(value, current);
  const theirs = fingerprint(value);
  const item: StandardsItem = {
    part: GLOBALS_PART,
    id: g.key,
    name: g.label,
    action: same ? 'same' : 'overwrite',
    state: stateOf(theirs, fingerprint(current), base),
    as: g.label,
    targetId: g.key,
    dependency: false,
  };
  return { model: same ? m : g.set(m, value), item, print: theirs };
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
): StandardsItem[] {
  const differing = uses.filter((u) => u.ours !== undefined && u.ours !== u.theirs);
  const usage = usageCounts(before, new Map(differing.map((u) => [u.targetId, u.part])));
  return uses.map((u) => {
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
    };
  });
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
  const modeOf = (slot: string): CollisionMode => {
    const part = partOfSlot(slot);
    return o.modes?.[part.key] ?? o.mode ?? part.defaultMode;
  };
  const baseOf = (key: string) => o.base?.[fingerprintKey(GLOBALS_PART, key)];
  const globals = GLOBAL_ITEMS.filter((g) => pkg.globals.includes(g.key));
  const steps: GlobalStep[] = [];
  let m = target;
  // Priority spojování dřív než materiály; úrovně se slučují podle názvu, takže materiály dostanou mapu
  // id úrovní zdroj → cíl (stejné id může v projektu patřit přejmenované, tedy jiné úrovni).
  const seed = new Map<Id, Id>(pkg.storeys);
  for (const g of globals.filter((x) => x.key === JOIN_PRIORITIES)) {
    const merged = mergedJoinPriorities(m.joinPriorities, source.joinPriorities, newId);
    steps.push(applyGlobal(m, g, merged.value, baseOf(g.key)));
    m = (steps.at(-1) as GlobalStep).model;
    for (const [from, to] of merged.map) seed.set(from, to);
  }
  const files = withAssets(m, pkg.model, newId);
  for (const [from, to] of files.map) seed.set(from, to);
  const r = importDefinitions(files.model, pkg.model, newId, {
    slots: STANDARDS_SLOTS,
    mode: modeOf,
    seed,
    keepIds: true,
    strictNames: true,
    linked: o.linked,
    fingerprint,
  });
  m = refitOverwritten(m, withStyleOrder(r.model, target, r.added), r.uses);
  m = withoutIdle(m, target);
  // Ostatní obecná nastavení až po definicích: efekty v nich odkazují šrafy už s id cíle.
  const ids = { exact: new Map<Id, Id>([...r.map].filter(([a, b]) => a !== b)), inner: new Map<Id, Id>() };
  for (const g of globals.filter((x) => x.key !== JOIN_PRIORITIES)) {
    steps.push(applyGlobal(m, g, remapIds(g.get(source), ids), baseOf(g.key)));
    m = (steps.at(-1) as GlobalStep).model;
  }
  if (o.check !== false) guard(target, m);
  const items = [...itemsOf(target, r.uses, pkg.picked, o.base), ...steps.map((s) => s.item)];
  const prints: Record<string, string> = {};
  for (const u of r.uses)
    if (actionOf(u) !== 'skip' && u.theirs) prints[fingerprintKey(u.part, u.sourceId)] = u.theirs;
  for (const s of steps) prints[fingerprintKey(GLOBALS_PART, s.item.id)] = s.print;
  return { model: m, items, skipped: pkg.skipped, prints, uses: r.uses };
}
