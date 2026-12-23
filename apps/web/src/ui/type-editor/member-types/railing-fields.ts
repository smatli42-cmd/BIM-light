// Zábradlí: číselná pole, názvy voleb, souhrny a věty (docs/maketa-editor-typu-ostatni.md 2.5).
import {
  RAIL_PROFILE_KEYS,
  type Model,
  type PostProfile,
  type RailingInfillKind,
  type RailingType,
  type RailProfile,
} from '@bim-light/core';
import { comma1 } from '../../beam-picture/index.ts';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { mm } from '../../field-picture/drawing.ts';
import { shortMaterial } from '../layer-types/summary.ts';
import type { FieldDef } from '../shell/kind.ts';

/** Názvy profilů na dlaždicích; rozměr je typický rozměr profilu, který volba nastaví. */
export const RAIL_TILES: Readonly<Record<RailProfile, string>> = {
  round: 'trubka Ø42',
  rect: 'jekl 40',
  flat: 'plochá 60',
  oval: 'ovál 60',
  'wood-round': 'dřevo Ø45',
  'wood-rect': 'dřevo 60',
};
const RAIL_SHORT: Readonly<Record<RailProfile, string>> = {
  round: 'trubka',
  rect: 'jekl',
  flat: 'plochá',
  oval: 'ovál',
  'wood-round': 'dřevo',
  'wood-rect': 'dřevo',
};
export const RAIL_ORDER = RAIL_PROFILE_KEYS;
export const POST_SHORT: Readonly<Record<PostProfile, string>> = {
  'rect-tube': 'jekl',
  'round-tube': 'trubka',
  flat: 'plochá ocel',
  timber: 'dřevěný hranol',
};
export const INFILL_NAMES: readonly (readonly [RailingInfillKind, string])[] = [
  ['bars', 'pruty'],
  ['cables', 'lanka'],
  ['glass', 'sklo'],
  ['panel', 'plech'],
  ['none', 'bez'],
];

export const isTube = (p: RailProfile | PostProfile): boolean =>
  p === 'round' || p === 'wood-round' || p === 'round-tube';

const size = (w: number, d: number, round: boolean): string =>
  round ? `Ø${comma1(w)}` : `${comma1(w)} × ${comma1(d)}`;
export const railSize = (t: RailingType): string =>
  size(t.topRail.width, t.topRail.depth, isTube(t.topRail.profile));

/** Popisky polí výplně podle druhu: mezera (nebo rozteč) a průřez. */
const FILL: Readonly<Record<RailingInfillKind, { gap?: string; size?: string }>> = {
  bars: { gap: 'Mezera nejvýš', size: 'Průřez prutu' },
  cables: { gap: 'Rozteč lanek nejvýš', size: 'Průměr lanka' },
  glass: { size: 'Tloušťka skla' },
  panel: { size: 'Tloušťka plechu' },
  none: {},
};

type Patch = (v: number) => object;

function railDefs(t: RailingType, def: Def): FieldDef[] {
  const { width, depth, profile } = t.topRail;
  if (isTube(profile))
    return [def('rail-w', 'Průměr', 'rail', 're', width, (v) => ({ topRail: { width: v, depth: v } }))];
  return [
    def('rail-w', 'Šířka', 'rail', 're', width, (v) => ({ topRail: { width: v } })),
    def('rail-d', 'Výška průřezu', 'raild', 're', depth, (v) => ({ topRail: { depth: v } })),
  ];
}

type Def = (id: string, label: string, k: string, v: string, value: number, patch: Patch) => FieldDef;

export function railingDefs(m: Model, id: string): FieldDef[] {
  const t = m.railingTypes[id];
  if (!t) return [];
  const def: Def = (name, label, k, v, value, patch) => ({
    ...{ id: `railing-type-${name}`, label, k, v, value, command: 'railingType.update' },
    params: (x) => ({ typeId: id, ...patch(x) }),
  });
  const { posts: p, infill: f } = t;
  const fill = FILL[f.kind];
  const post = (key: string) => (v: number) => ({ posts: { [key]: v } });
  const infill = (key: string) => (v: number) => ({ infill: { [key]: v } });
  return [
    ...railDefs(t, def),
    ...(p.mount === 'side' ? [def('anchor', 'Délka kotvení', 'anc', 're', p.anchor, post('anchor'))] : []),
    def('post', 'Průřez podél', 'postw', 're', p.width, post('width')),
    def('post-d', 'Průřez napříč', 'post', 're', p.depth, post('depth')),
    def('spacing', 'Rozteč nejvýš', 'pitch', 'po', p.spacing, post('spacing')),
    ...(fill.gap ? [def('gap', fill.gap, 'gap', 'po', f.spacing, infill('spacing'))] : []),
    ...(fill.size ? [def('size', fill.size, 'fill', 'po', f.size, infill('size'))] : []),
    ...(f.kind === 'none'
      ? []
      : [def('bottom', 'Mezera dole', 'bot', 'po', f.bottomGap, infill('bottomGap'))]),
    def('ext-start', 'Přesah na začátku', 'ovs', 'po', t.extensionStart, (v) => ({ extensionStart: v })),
    def('ext-end', 'Přesah na konci', 'ove', 'po', t.extensionEnd, (v) => ({ extensionEnd: v })),
  ];
}

const material = (m: Model, id: string | null): string =>
  id ? shortMaterial(m.materials[id]?.name ?? '—') : 'bez materiálu';

function infillSum({ infill: f }: RailingType): string {
  const s = comma1(f.size);
  switch (f.kind) {
    case 'bars':
      return `svislé pruty ${s} · mezera do ${mm(f.spacing)}`;
    case 'cables':
      return `lanka Ø${s} · po ${mm(f.spacing)}`;
    case 'glass':
      return `sklo ${s} · mezera dole ${mm(f.bottomGap)}`;
    case 'panel':
      return `plech ${s} · mezera dole ${mm(f.bottomGap)}`;
    case 'none':
      return 'bez výplně';
  }
}

export function railingSums(m: Model, t: RailingType) {
  const { posts: p, topRail: r } = t;
  const post = `${POST_SHORT[p.profile]} ${size(p.width, p.depth, isTube(p.profile))} · po ${mm(p.spacing)}`;
  return {
    rail: `${RAIL_SHORT[r.profile]} ${railSize(t)} · ${material(m, r.materialId)}`,
    post: p.width > 0 ? `${post} · ${p.mount === 'side' ? 'z boku' : 'shora'}` : 'bez sloupků',
    fill: infillSum(t),
    ends: `přesah ${mm(t.extensionStart)} a ${mm(t.extensionEnd)} · ${t.end === 'down' ? 'ohyb dolů' : 'rovně'}`,
    props: `${t.mark} · IfcRailingType`,
  };
}

/** Řádek seznamu: „madlo Ø42 · mezera 80“, „sklo 12 · madlo 40 × 40“. */
export function railingRow(t: RailingType): string {
  const rail = `madlo ${railSize(t)}`;
  const { kind, spacing, size: s } = t.infill;
  if (kind === 'bars') return `${rail} · mezera ${mm(spacing)}`;
  if (kind === 'cables') return `${rail} · lanka po ${mm(spacing)}`;
  if (kind === 'none') return `${rail} · bez výplně`;
  return `${kind === 'glass' ? 'sklo' : 'plech'} ${comma1(s)} · ${rail}`;
}

export const RAILING_HELP: Readonly<Record<string, FieldHint>> = {
  rail: ['Madlo', 'profil, který se drží rukou; rozměr je v řezu zvětšený.'],
  raild: ['Výška průřezu madla', 'svislý rozměr profilu; v řezu je zvětšený.'],
  post: ['Sloupek', 'průřez podél a napříč zábradlím.'],
  anc: ['Kotvení', 'shora do desky, nebo z boku na její čelo.'],
  pitch: ['Rozteč sloupků', 'nejvyšší dovolená; pole se rozdělí na stejné díly.'],
  step: ['Sloupek na stupni', 'kde na nášlapu sloupek stojí.'],
  fill: ['Výplň', 'co brání propadnutí mezi sloupky.'],
  gap: ['Mezera mezi pruty', 'nejvyšší dovolená; skutečná vyjde z dělení pole.'],
  bot: ['Mezera dole', 'mezi podlahou a spodní hranou výplně.'],
  endk: ['Zakončení madla', 'platí pro oba konce.'],
  ovs: ['Přesah na začátku', 'o kolik madlo přesahuje začátek; platí na rameni schodů.'],
  ove: ['Přesah na konci', 'o kolik madlo přesahuje konec; platí na rameni schodů.'],
  hgt: ['Výška zábradlí', 'nastavuje se u nakresleného zábradlí.'],
};
const CABLES: FieldHint = ['Rozteč lanek', 'nejvyšší dovolená; skutečná vyjde z dělení výšky.'];
export const railingHelp = (m: Model, id: string) =>
  m.railingTypes[id]?.infill.kind === 'cables' ? { ...RAILING_HELP, gap: CABLES } : RAILING_HELP;
