// Výběr položek zdroje a jejich závislostí jako malý model (návrh šablon a pohledů 5.1: „závislosti jdou samy“).
// Co vybraná položka potřebuje, dohledá stejná cesta jako u schránky – kontrola celistvosti nad balíčkem hlásí
// odkazy do prázdna a ty se doplní ze zdroje (styl → kombinace vrstev → vrstvy, typ → skladba → materiál);
// navíc cíle podmínek pravidel grafiky (materiál, typ) a šrafy z efektů. Pohledy se párují s podlažím podle
// názvu; pohled k podlaží, které cíl nemá, se přeskočí. Vazby pohledu na prvky zdroje se nepřenášejí.
import { isLibraryBlock } from '../block/types.ts';
import { putDef, recordsOf } from '../clipboard/definitions.ts';
import { withOwnLabelTypes, type Def } from '../clipboard/def-rules.ts';
import { closure, skeleton, withLabelTypes } from '../clipboard/pack.ts';
import { stringsIn } from '../clipboard/remap.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { filterFor } from '../schedule/filter-scope.ts';
import type { ScheduleFilter } from '../schedule/types.ts';
import { cleanView } from '../template/strip.ts';
import { GLOBAL_ITEMS, globalItem } from './globals.ts';
import { GLOBALS_PART, partOf, STANDARDS_PARTS, STANDARDS_SLOTS, type StandardsPart } from './parts.ts';
import type { StandardsSelection, StandardsSkipped } from './types.ts';
import { withoutOwnStyle } from '../table-style/resolve.ts';

export interface StandardsPackage {
  /** Vybrané položky a jejich závislosti ve tvaru projektu. */
  readonly model: Model;
  /** Výslovně vybrané položky („část modelu/id“); ostatní v balíčku jsou závislosti. */
  readonly picked: ReadonlySet<string>;
  /** Vybraná obecná nastavení (klíče). */
  readonly globals: readonly string[];
  /** Podlaží zdroje → podlaží cíle se stejným názvem. */
  readonly storeys: ReadonlyMap<Id, Id>;
  readonly skipped: readonly StandardsSkipped[];
}

/** Položky části, které zdroj nabízí (pohledy: jen uložené – pracovní okno podlaží se nepřebírá; značky 2D bez
 * pracovních kreseb profilů, dílců a značek typů). */
export function offered(source: Model, part: StandardsPart): Def[] {
  if (!part.slot) return [];
  const recs = Object.values(recordsOf(source, part.slot));
  if (part.key === 'views') return recs.filter((r) => r['saved'] === true);
  if (part.key === 'blocks') return Object.values(source.blocks).filter(isLibraryBlock) as unknown as Def[];
  return recs;
}

/** Proč položku nejde převzít, jinak nic. */
const refused = (slot: string, rec: Def): string | undefined =>
  slot === 'views3d' && rec['piece'] ? 'pohled patří výkresu kusu nábytku' : undefined;

const ALL: StandardsSelection = Object.fromEntries(STANDARDS_PARTS.map((p) => [p.key, true]));

function pickGlobals(sel: true | readonly string[]): string[] {
  if (sel === true) return GLOBAL_ITEMS.map((g) => g.key);
  return sel.map((k) => globalItem(k)?.key ?? fail('not-found', `Obecné nastavení „${k}“ neexistuje`));
}

function pickRecords(source: Model, part: StandardsPart, sel: true | readonly string[]): Def[] {
  const all = offered(source, part);
  if (sel === true) return all;
  return sel.flatMap((want) => {
    const hits = all.filter((r) => r.id === want || r.name === want);
    if (!hits.length) fail('not-found', `Zdroj nemá v části „${part.label}“ položku „${want}“`);
    return hits;
  });
}

/** Podlaží zdroje → podlaží cíle stejného názvu (odspodu, každé cílové nejvýš jednou). */
function pairStoreys(source: Model, target: Model): Map<Id, Id> {
  const byLevel = <T extends { elevation: number }>(a: T, b: T) => a.elevation - b.elevation;
  const free = Object.values(target.storeys).sort(byLevel);
  const map = new Map<Id, Id>();
  for (const s of Object.values(source.storeys).sort(byLevel)) {
    const i = free.findIndex((t) => t.name === s.name);
    if (i >= 0) map.set(s.id, (free.splice(i, 1)[0] as { id: Id }).id);
  }
  return map;
}

const count = (m: Model): number =>
  STANDARDS_SLOTS.reduce((n, slot) => n + Object.keys(recordsOf(m, slot)).length, 0);

/** Kde hledat cíl podmínky pravidla grafiky (style/conditions.ts). */
const CONDITION_SLOTS: Readonly<Record<string, readonly string[]>> = {
  materialId: ['materials'],
  roomCategory: ['roomCategories'],
  electroGroup: ['electroGroups'],
  typeId: STANDARDS_PARTS.filter((p) => p.group === 'types').map((p) => p.slot as string),
};

/** Doplní definice, na které se ptají podmínky pravidel (pravidlo „materiál = Beton“ potřebuje ten materiál). */
function withRuleTargets(source: Model, m: Model): Model {
  let out = m;
  for (const rule of Object.values(m.display.rules))
    for (const c of rule.conditions) {
      const values = Array.isArray(c.value) ? c.value : [c.value];
      for (const slot of CONDITION_SLOTS[c.property] ?? [])
        for (const v of values) {
          const rec = typeof v === 'string' ? recordsOf(source, slot)[v] : undefined;
          if (rec && !recordsOf(out, slot)[rec.id]) out = putDef(out, slot, rec);
        }
    }
  return out;
}

/** Předloha podhledu odkazuje skladbu úrovně a průřez hrany; chybějící jí nevadí, proto je celistvost nehlásí. */
function withPresetTypes(source: Model, m: Model): Model {
  const used = stringsIn(Object.values(m.ceilingPresets));
  let out = m;
  for (const slot of ['ceilingTypes', 'profiles'])
    for (const [id, rec] of Object.entries(recordsOf(source, slot)))
      if (used.has(id) && !recordsOf(out, slot)[id]) out = putDef(out, slot, rec);
  return out;
}

/**
 * Doplní povrchy a šrafy, na které odkazují záznamy balíčku (efekt pravidla, grafika kategorie stylu, výchozí
 * povrch materiálu, šrafa povrchu), a výchozí typy popisek.
 */
function withHatches(source: Model, m: Model, extra: readonly unknown[]): Model {
  let out = m;
  const looks = stringsIn([m.materials, extra]);
  for (const [id, look] of Object.entries(source.display.appearances ?? {}))
    if (looks.has(id) && !out.display.appearances?.[id])
      out = putDef(out, 'display.appearances', look as unknown as Def);
  const d = out.display;
  const used = stringsIn([d.rules, d.styles, d.hatches, d.appearances, out.views, out.views3d, extra]);
  for (const [id, hatch] of Object.entries(source.display.hatches))
    if (used.has(id) && !out.display.hatches[id])
      out = putDef(out, 'display.hatches', hatch as unknown as Def);
  return withLabelTypes(source, out, stringsIn(extra));
}

function closed(source: Model, start: Model, globals: readonly unknown[]): Model {
  let m = start;
  for (let round = 0; round < 20; round++) {
    const next = withHatches(
      source,
      withPresetTypes(source, withRuleTargets(source, closure(source, m))),
      globals,
    );
    const done = count(next) === count(m);
    m = next;
    if (done) break;
  }
  return m;
}

/** Bez obsahu projektu: jen podlaží, která má i cíl (prázdný výběr 3D pohledu = všechna), složky bez pohledů. */
function withoutContent(slot: string, rec: Def, storeys: ReadonlyMap<Id, Id>): Def {
  if (slot === 'viewFolders') return { ...rec, items: [] };
  const known = (ids: unknown) => (ids as readonly Id[]).filter((id) => storeys.has(id));
  if (slot === 'views3d' && Array.isArray(rec['storeyIds'])) {
    const ids = known(rec['storeyIds']);
    return { ...rec, storeyIds: ids.length ? ids : null };
  }
  if (slot === 'schedules') {
    return { ...rec, filter: filterFor(rec['filter'] as ScheduleFilter, (id) => storeys.has(id)) };
  }
  return rec;
}

/** Pohled jen se svým stylem: styly s odloženými úpravami (view/by-style.ts) by se jinak přenesly a přepsaly místní. */
function shownLook(v: Def): Def {
  const { localByStyle: _other, ...rest } = v;
  return rest as Def;
}

/** Balíček převzetí: vybrané položky zdroje (bez vazeb na prvky) a vše, na co odkazují. */
export function packStandards(from: Model, target: Model, parts?: StandardsSelection): StandardsPackage {
  const source = withOwnLabelTypes(from);
  const storeys = pairStoreys(source, target);
  const picked = new Set<string>();
  const skipped: StandardsSkipped[] = [];
  let globals: string[] = [];
  let m = skeleton(source);
  for (const [key, sel] of Object.entries(parts ?? ALL)) {
    const part = partOf(key);
    if (!part) return fail('invalid-params', `Neznámá část nastavení „${key}“`);
    if (key === GLOBALS_PART) {
      globals = pickGlobals(sel);
      continue;
    }
    const slot = part.slot as string;
    for (const raw of pickRecords(source, part, sel)) {
      const storey = slot === 'views' ? (raw['storeyId'] as Id) : null;
      if (storey && !storeys.has(storey)) {
        const name = source.storeys[storey]?.name ?? storey;
        skipped.push({ part: key, name: String(raw.name), reason: `podlaží „${name}“ v projektu není` });
        continue;
      }
      const why = refused(slot, raw);
      if (why) {
        skipped.push({ part: key, name: String(raw.name), reason: why });
        continue;
      }
      const view = slot === 'views' || slot === 'views3d';
      // Vlastní styl tabulky cíl nemá: výkaz si jeho vzhled nese jako odchylku.
      const own =
        slot === 'schedules' ? (withoutOwnStyle(source, raw as never, target) as unknown as Def) : raw;
      const rec = withoutContent(slot, view ? shownLook(cleanView(raw as never)) : own, storeys);
      m = putDef(m, slot, rec);
      picked.add(`${slot}/${rec.id}`);
    }
  }
  const values = globals.map((k) => globalItem(k)?.get(source));
  return { model: closed(source, m, values), picked, globals, storeys, skipped };
}
