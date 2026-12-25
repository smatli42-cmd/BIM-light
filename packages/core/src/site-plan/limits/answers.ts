// Odpovědi služeb → řádky seznamu (navrh-situace 6.8). Hlavní pravidlo: „ne“ smí vyjít jen tehdy, když odpověděly všechny
// vrstvy řádku a žádná nic nenašla. Vrstva bez odpovědi = `null` a řádek je „nezjištěno“, nebo to u nálezu napíše.
import type { JtskPoint } from '../../terrain/types.ts';
import { UNKNOWN } from './kinds.ts';
import type { AskKey } from './services.ts';
import type { LimitKind, LimitRow } from './types.ts';

export type Found = Readonly<Record<string, unknown>>;
export interface Reply {
  readonly rows: readonly Found[];
  /** Služba poslala jen část nálezů. */
  readonly more: boolean;
}
/** Odpověď vrstvy; null = služba neodpověděla. */
export type Replies = (key: AskKey) => Reply | null;
type Answer = Pick<LimitRow, 'state' | 'text'>;

const str = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 100) : '');
const names = (rows: readonly Found[], ...fields: string[]) =>
  [...new Set(rows.map((r) => fields.map((f) => str(r[f])).find(Boolean) ?? ''))].filter(Boolean);

/** Výčet do 100 znaků, zbytek „a další“: jedna služba s desítkami nálezů nesmí zaplnit řádek. */
function list(items: readonly string[]): string {
  const [first = '', ...rest] = [...new Set(items)].map((t) => t.slice(0, 100));
  let text = first;
  for (const [i, t] of rest.entries()) {
    if (text.length + t.length > 100) return `${text} a další (${rest.length - i})`;
    text += `, ${t}`;
  }
  return text;
}

/** Část řádku: dotaz, jak nález napsat a jak pojmenovat, když chybí. */
interface Part {
  readonly key: AskKey;
  readonly say: (rows: readonly Found[]) => string;
  readonly miss: string;
}
const part = (key: AskKey, miss: string, say: Part['say']): Part => ({ key, miss, say });
/** „pásmo Slavín“; bez názvu jen „pásmo“. */
const named = (key: AskKey, what: string, ...fields: string[]) =>
  part(key, what, (rows) => [what, list(names(rows, ...fields))].filter(Boolean).join(' '));

function combine(r: Replies, parts: readonly Part[], none = 'mimo'): Answer {
  const all = parts.map((p) => ({ p, got: r(p.key) }));
  const hits = all.flatMap(({ p, got }) => (got?.rows.length ? [p.say(got.rows)] : []));
  const lost = all.flatMap(({ p, got }) => (got ? [] : [p.miss]));
  if (hits.length) return { state: 'yes', text: hits.join('; ') + (lost.length ? `; ${UNKNOWN}: ${list(lost)}` : '') };
  if (!lost.length) return { state: 'no', text: none };
  return { state: 'unknown', text: lost.length === all.length ? UNKNOWN : `${UNKNOWN}: ${list(lost)}; ostatní ${none}` };
} // prettier-ignore

const MONUMENT = 'PrStavNazev';

/** „3 (činžovní dům, škola a další)“ a zvlášť, co stojí přímo na místě. */
function monuments(r: Replies): Answer {
  const [near, here] = [['nationalNear', 'monumentNear'], ['nationalHere', 'monumentHere']].map((keys) => keys.map((k) => r(k as AskKey))) as [(Reply | null)[], (Reply | null)[]]; // prettier-ignore
  const rows = [...near, ...here].flatMap((x) => x?.rows ?? []);
  const lost = near.some((x) => !x);
  if (!rows.length) return [...near, ...here].some((x) => !x) ? { state: 'unknown', text: UNKNOWN } : { state: 'no', text: 'žádná' };
  const count = new Set(rows.map((x) => x['PrStav_id'] ?? x[MONUMENT])).size;
  const all = names(rows, MONUMENT);
  const some = all.slice(0, 2).join(', ') + (all.length > 2 ? ' a další' : '');
  const more = near.some((x) => x?.more) ? 'víc než ' : '';
  const own = names(here.flatMap((x) => x?.rows ?? []), MONUMENT); // prettier-ignore
  const on = own.length ? `; přímo na místě ${list(own)}` : '';
  const miss = [...(lost ? ['část památek'] : []), ...(here.some((x) => !x) ? ['zda je přímo na místě'] : [])];
  return { state: 'yes', text: `${more}${count} (${some})${on}${miss.length ? `; ${UNKNOWN}: ${miss.join(', ')}` : ''}` };
} // prettier-ignore

function archaeology(r: Replies): Answer {
  const a = combine(r, [
    named('finds1', 'ÚAN I', 'Nazev'),
    named('finds2', 'ÚAN II', 'Nazev'),
    part('finds2band', 'ÚAN II, pásmo', () => 'ÚAN II, pásmo'),
  ]);
  if (a.state !== 'no') return a;
  const four = r('finds4');
  if (!four) return { state: 'unknown', text: `${UNKNOWN}: ÚAN IV; ÚAN I a II tu není` };
  return four.rows.length
    ? { state: 'info', text: 'zasahuje ÚAN IV, tam se nález nečeká' }
    : { state: 'info', text: 'ÚAN III, nález nejde vyloučit' };
}

const RADON = ['', 'nízký', 'střední', 'vysoký'];
function radon(r: Replies): Answer {
  const got = r('radon')?.rows.map((x) => Number(x['radon_idx'])) ?? [];
  const known = [...new Set(got.filter((v) => RADON[v]))].sort();
  if (!known.length) return { state: 'unknown', text: `${UNKNOWN}; pro stavbu změřit` };
  const range = [...new Set([known[0], known.at(-1)])].map((v) => RADON[v as number]).join(' až ');
  return { state: 'info', text: `${range}, z mapy 1 : 50 000; pro stavbu změřit` };
}

const depth = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
function boreholes(r: Replies, [e, n]: JtskPoint): Answer {
  const got = r('boreholes');
  if (!got) return { state: 'unknown', text: UNKNOWN };
  if (!got.rows.length) return { state: 'info', text: 'žádný v databázi' };
  // Databáze má X na jih a Y na západ, obojí kladně.
  const far = (b: Found) => Math.hypot(Number(b['y']) + e, Number(b['x']) + n);
  const near = got.rows
    .filter((b) => Number(b['hloubka']) > 0 && Number.isFinite(far(b)))
    .sort((a, b) => far(a) - far(b))
    .slice(0, 2)
    .map((b) => depth(Number(b['hloubka'])));
  const deep = near.length > 1 ? `, nejbližší hloubky ${near.join(' a ')} m` : near.length ? `, nejbližší hloubka ${near[0]} m` : ''; // prettier-ignore
  return { state: 'info', text: `${got.more ? 'víc než ' : ''}${got.rows.length} v databázi${deep}` };
}

function trees(r: Replies): Answer {
  return combine(
    r,
    [
      part('tree', 'památný strom', (x) => list(names(x, 'nazev')) || 'památný strom'),
      part('treeBand', 'ochranné pásmo stromu', () => 'místo je v ochranném pásmu stromu'),
    ],
    'žádný',
  );
}

/** Q100 obsahuje menší povodně; ty jsou jen doplněk a jejich výpadek u místa mimo Q100 nic neznamená. */
function flood(r: Replies): Answer {
  const river = (key: AskKey, what: string) => named(key, what, 'NAZ_TOK');
  const outside = r('flood100')?.rows.length === 0;
  const small = (['flood20', 'flood5'] as const).filter((k) => !outside || r(k)?.rows.length);
  const parts = [river('flood100', 'Q100'), river('floodActive', 'aktivní zóna')];
  const less = small.map((k) => part(k, k === 'flood20' ? 'Q20' : 'Q5', () => (k === 'flood20' ? 'i Q20' : 'i Q5')));
  const a = combine(r, [...parts, ...less]);
  const calm = a.state === 'yes' && r('floodActive')?.rows.length === 0;
  return calm ? { ...a, text: `${a.text}; aktivní zóna ne` } : a;
} // prettier-ignore

function water(r: Replies): Answer {
  const zone = (rows: readonly Found[]) => {
    const steps = [...new Set(rows.map((x) => str(x['STUPEN'])))].filter(Boolean);
    const name = list(names(rows, 'NAZEV_AKCE', 'NAZEV'));
    return [name || 'ochranné pásmo', steps.length ? `stupeň ${steps.join(', ')}` : ''].filter(Boolean).join(', '); // prettier-ignore
  };
  return combine(r, [
    part('waterSource', 'pásmo zdroje', zone),
    part('waterReservoir', 'pásmo nádrže', zone),
    named('waterArea', 'CHOPAV', 'NAZ_CHO'),
  ]);
}

function nature(r: Replies): Answer {
  const area = (key: AskKey, miss: string, before = '') =>
    part(key, miss, (rows) => before + list(rows.map((x) => [str(x['KAT']), str(x['NAZEV'])].filter(Boolean).join(' ')).map((t) => t || miss))); // prettier-ignore
  return combine(r, [
    area('natureLarge', 'národní park nebo CHKO'),
    area('natureSmall', 'maloplošné území'),
    area('natureBand', 'ochranné pásmo území', 'ochranné pásmo '),
    area('natureContract', 'smluvně chráněné území'),
    named('birds', 'ptačí oblast', 'NAZEV'),
    named('habitats', 'evropsky významná lokalita', 'NAZEV'),
  ]);
}

const ACTIVITY = ['', 'aktivní', 'dočasně uklidněný', 'uklidněný'];
function ground(r: Replies): Answer {
  const slide = (rows: readonly Found[]) => {
    const how = [...new Set(rows.map((x) => ACTIVITY[Number(x['aktivita'])] ?? ''))].filter(Boolean);
    return ['sesuv', list(names(rows, 'nazev')), how.length ? `(${how.join(', ')})` : ''].filter(Boolean).join(' '); // prettier-ignore
  };
  return combine(r, [
    named('mined', 'poddolované území', 'nazev'),
    ...(['slideArea', 'slideLine', 'slidePoint'] as const).map((k) => part(k, 'sesuv', slide)),
  ]);
}

function soil(r: Replies): Answer {
  const got = r('soil');
  if (!got) return { state: 'unknown', text: UNKNOWN };
  const codes = names(got.rows, 'nazev').sort();
  // Nález bez kódu není „v místě není“: služba jen neřekla, který to je.
  if (got.rows.length && !codes.length) return { state: 'unknown', text: UNKNOWN };
  return { state: 'info', text: list(codes) || 'v místě není' };
}

const NPU_ZONES: readonly Part[] = [
  part('zone', 'zóna', (x) => list(names(x, MONUMENT)) || 'památková zóna'),
  named('reserve', 'rezervace', MONUMENT),
  named('landscapeZone', 'krajinná zóna', MONUMENT),
];

export const LIMIT_ANSWERS: Readonly<Record<LimitKind, (r: Replies, at: JtskPoint) => Answer>> = {
  zone: (r) => combine(r, NPU_ZONES),
  protection: (r) => combine(r, [part('protection', 'pásmo', (x) => list(names(x, MONUMENT)) || 'ochranné pásmo')]), // prettier-ignore
  monument: monuments,
  archaeology,
  radon,
  boreholes,
  tree: trees,
  flood,
  water,
  nature,
  ground,
  soil,
  plan: () => ({ state: 'unknown', text: `${UNKNOWN}, viz národní geoportál` }),
};

/** Vrstvy, na které se řádek ptá. */
export const LIMIT_ASKS: Readonly<Record<LimitKind, readonly AskKey[]>> = {
  zone: ['zone', 'reserve', 'landscapeZone'],
  protection: ['protection'],
  monument: ['nationalNear', 'monumentNear', 'nationalHere', 'monumentHere'],
  archaeology: ['finds1', 'finds2', 'finds2band', 'finds4'],
  radon: ['radon'],
  boreholes: ['boreholes'],
  tree: ['tree', 'treeBand'],
  flood: ['flood100', 'floodActive', 'flood20', 'flood5'],
  water: ['waterSource', 'waterReservoir', 'waterArea'],
  nature: ['natureLarge', 'natureSmall', 'natureBand', 'natureContract', 'birds', 'habitats'],
  ground: ['mined', 'slideArea', 'slideLine', 'slidePoint'],
  soil: ['soil'],
  plan: [],
};
