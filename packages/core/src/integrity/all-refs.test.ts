// Hlídač úplnosti kontroly celistvosti: v ukázkách se každý odkaz (hodnota nebo klíč rovný id jiného záznamu)
// přepíše na neexistující id a kontrola to musí poznat. Podle ní se hledá, co s kopií do jiného projektu přenést
// (clipboard/pack.ts) – nehlídaný odkaz = ztracený materiál nebo typ (revize 2026-12-24 RD-69 až RD-71).
import { expect, it } from 'vitest';
import { sequentialIds, type Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { checkIntegrity } from './check.ts';

const GONE = 'neexistuje';
/** Ukázky, ve kterých jsou dohromady všechny druhy odkazů. */
const SCENES = [
  ...['dum', 'dum-podkrovi', 'pult-knihovna', 'zarizovaci-predmety', 'police', 'ed34', 'i1c'],
  ...['popiska-nabytku', 'editor-typu-povrchy', 'schodiste-atyp', 'calouneni', 'zaklady-vykres', 'ed5'],
  ...['tvary-profilu', 'interier', 'docasne-koty-prvky', 'vyklopy-nohy', 'calouneny-panel', 'spolecne-dily'],
  ...[
    'deleni-ploch',
    'atyp-grafika',
    'a3b',
    'strechy-p3',
    'podhledy-kazety',
    'knihovna-materialu',
    'vlastni-dily',
  ],
  ...[
    'schranka-podlazi',
    'menu-desky',
    'podhledy-zarizeni',
    'editor-typu-schodiste',
    'sparorez-3d',
    'menu-cela',
  ],
  ...[
    'technicka-mistnost',
    'situace-omezeni',
    'odvodneni',
    'deleni-podlahy',
    'vykresy',
    'menu-skupiny',
    'ed2',
  ],
  ...[
    'popisky-okna',
    '3d-na-vykrese',
    'vyskova-sipka',
    'sablony',
    'plocha-strecha-p4',
    'krov-stolice',
    'atyp',
  ],
  ...['koty-oken', 'koty-styly', 'kreslo-usak', 'zabradli', 'styly-vlastni', 'znacky', 'skupiny', 'atyp-a2'],
  ...['koupelna-osa', 'popisky-steny', 'vikyr-siroky', 'z10-probourani', 'desky-d4', 'pohled-steny-edit'],
  'popisky-rezy',
];
/**
 * Záměrně nehlídané: odkaz na položku knihovny programu a na výkres podhledů (smazaný list nebo řez příkaz založí
 * znovu, commands/ceiling/sheet.ts).
 */
const FREE = [/\.source\.itemId$/, /\.ceilingSheet\.(sheetId|sectionId)$/];

/** Druh záznamu v poli: kóta ke stěně a kóta k desce jsou dvě různé kontroly, i když se pole jmenuje stejně. */
const MARKS = ['kind', 'outline', 'side', 'on', 'at', 'host'];

type Path = readonly (string | number)[];
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

function idsOf(m: Model): Set<Id> {
  const parts = [...Object.values(m), ...Object.values(m.display)].filter(isRec);
  const own = parts.flatMap((p) => Object.entries(p).filter(([k, v]) => isRec(v) && v['id'] === k));
  return new Set([...own.map(([k]) => k), ...m.joinPriorities.levels.map((l) => l.id)]);
}

const markOf = (v: Rec, ids: ReadonlySet<Id>) => {
  const own = MARKS.map((k) => v[k]).filter((x): x is string => typeof x === 'string' && !ids.has(x));
  return own.length ? `<${own.join()}>` : '';
};

/** Všechny odkazy v hodnotě: cesta, obecný název pole a jestli je odkazem klíč. */
function* refsIn(
  v: unknown,
  ids: ReadonlySet<Id>,
  path: Path,
  name: string,
): Generator<[Path, string, boolean]> {
  if (typeof v === 'string' && ids.has(v) && !name.endsWith('.id')) yield [path, name, false];
  else if (Array.isArray(v))
    for (const [i, x] of v.entries()) yield* refsIn(x, ids, [...path, i], `${name}[]`);
  else if (isRec(v))
    for (const [k, x] of Object.entries(v)) {
      const key = ids.has(k);
      const next = `${name}${markOf(v, ids)}.${key ? '{id}' : k}`;
      if (key) yield [[...path, k], next, true];
      yield* refsIn(x, ids, [...path, k], next);
    }
}

function broken(v: unknown, [at, ...rest]: Path, key: boolean): unknown {
  if (at === undefined) return GONE;
  if (Array.isArray(v)) return v.map((x, i) => (i === at ? broken(x, rest, key) : x));
  const { [at]: x, ...others } = v as Rec;
  return key && !rest.length ? { ...others, [GONE]: x } : { ...others, [at]: broken(x, rest, key) };
}

function* allRefs(m: Model): Generator<[Path, string, boolean]> {
  const ids = idsOf(m);
  for (const [part, recs] of Object.entries(m)) {
    if (!isRec(recs)) continue;
    const groups = part === 'display' ? Object.entries(recs).map(([k, v]) => [[part, k], v] as const) : [];
    for (const [at, group] of groups.length ? groups : [[[part], recs] as const])
      if (isRec(group))
        for (const [id, rec] of Object.entries(group)) yield* refsIn(rec, ids, [...at, id], at.join('.'));
  }
}

it('základy 1–3 / celistvost: každý odkaz v modelu kontrola hlídá', () => {
  const seen = new Set<string>();
  const missed = new Map<string, string>();
  const scenes = SCENES.map(
    (key) => [key, () => buildSample(findSample(key) as Sample, sequentialIds())] as const,
  );
  for (const [key, build] of [['druhy', () => kindsScene().model] as const, ...scenes]) {
    const m = build();
    const known = new Set(checkIntegrity(m).map((i) => i.message));
    for (const [path, name, isKey] of allRefs(m)) {
      if (seen.has(name) || FREE.some((f) => f.test(name))) continue;
      const bad = broken(m, path, isKey) as Model;
      if (checkIntegrity(bad).some((i) => !known.has(i.message))) {
        seen.add(name);
        missed.delete(name);
      } else missed.set(name, key);
    }
  }
  expect([...missed]).toEqual([]);
  expect(seen.size).toBeGreaterThan(400);
}, 120_000);
