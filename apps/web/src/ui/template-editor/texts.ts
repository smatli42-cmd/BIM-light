// Texty panelu editoru šablon podle schválené makety: souhrny sekcí, rozměry a poloha dílu, počty česky. Čistá
// data z šablony a jejího výpočtu, bez DOM – sekce je jen vypíšou.
import {
  CUT_ROLE,
  VOID_ROLE,
  formulaValue,
  FUNCTION_RULES,
  neededSizes,
  PART_KINDS,
  partKindOf,
  sizeMeasure,
  wholeSolids,
  type CustomTemplate,
  type Formula,
  type Model,
  type ParamDef,
  type PartDef,
  type TemplateEvaluation,
} from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { IconName } from '../icons/paths.ts';

/** 1040.04 → „1040“, 12.5 → „12,5“. */
export const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

/** Počet česky: 1 míra, 2 míry, 5 měr. */
export const count = (n: number, one: string, few: string, many: string) =>
  `${n} ${n === 1 ? one : n > 1 && n < 5 ? few : many}`;

/** Hodnota vzorce v poli: číslo, volba, u podmínky ano / ne. */
export function shownValue(v: number | string | null, yesNo = false): string | null {
  if (v === null) return null;
  if (yesNo) return v ? 'ano' : 'ne';
  return typeof v === 'number' ? num(v) : v;
}

export const paramText = (p: ParamDef, v: unknown) =>
  p.unit === 'ano/ne' ? (v ? 'ano' : 'ne') : typeof v === 'number' ? num(v) : String(v);

/** „600–2000 · krok 10“; bez mezí prázdné. */
export function rangeText(p: ParamDef): string {
  if (p.unit === 'ano/ne') return 'ano / ne';
  if (p.options) return p.options.join(' / ');
  const { min, max } = p;
  const range =
    min !== undefined && max !== undefined
      ? `${num(min)}–${num(max)}`
      : min !== undefined
        ? `od ${num(min)}`
        : max !== undefined
          ? `do ${num(max)}`
          : '';
  return [range, p.step !== undefined ? `krok ${num(p.step)}` : ''].filter(Boolean).join(' · ');
}

/** Tělesa dílu ve výpočtu (kopie i zrcadlení). */
export const solidsOf = (e: TemplateEvaluation, id: string) => wholeSolids(e.solids, id);

/** Rozměry dílu „50 × 50 × 380“; skrytý díl se spočte ze vzorců. */
export function partSize(e: TemplateEvaluation, p: PartDef): string {
  const s = solidsOf(e, p.id)[0];
  if (s) return [s.dx, s.dy, s.dz].map(num).join(' × ');
  const v = (f: Formula | undefined) => (f === undefined ? null : formulaValue(f, e.values));
  return neededSizes(p)
    .map((k) => shownValue(v(p[k])) ?? '?')
    .join(' × ');
}

/** Souhrn polohy: „50 × 50 × 380, 30 od kraje“. */
export function positionText(e: TemplateEvaluation, p: PartDef): string {
  const s = solidsOf(e, p.id)[0];
  const size = partSize(e, p);
  if (!s) return size;
  const top = Math.max(...e.solids.map((x) => x.z + x.dz));
  if (s.z > 0.05) return `${size}, ${s.z + s.dz >= top - 0.05 ? 'nahoře' : `ve výšce ${num(s.z)}`}`;
  return s.x > 0.05 ? `${size}, ${num(s.x)} od kraje` : `${size}, na podlaze`;
}

export const MIRROR_TEXT = { x: 'do šířky', y: 'do hloubky' } as const;
export const REPEAT_AXES = [
  ['dx', 'do šířky'],
  ['dy', 'dozadu'],
  ['dz', 'nahoru'],
] as const;

export function repeatText(p: PartDef): string {
  const r = p.repeat;
  const dirs = REPEAT_AXES.filter(([k]) => r?.[k] !== undefined).map(([, name]) => name);
  const list = [
    r && `${r.count}× ${dirs.join(' a ') || 'na místě'}`,
    p.mirror && `zrcadlit ${MIRROR_TEXT[p.mirror]}`,
  ].filter(Boolean);
  return list.join(', ') || 'jeden kus';
}

export const whenText = (p: PartDef) => (p.when === undefined ? 'vždy' : `jen když ${p.when}`);

/** Ikona druhu dílu; neznámý tvar má obecnou kostku. */
const KIND_ICON: Readonly<Record<string, IconName>> = {
  box: 'cube',
  roundedBox: 'part-rounded',
  cylinder: 'part-cylinder',
  extrusion: 'part-extrusion',
  pathProfile: 'part-path',
  cut: 'part-cut',
  cushion: 'part-cushion',
};
export const kindIcon = (key: string | undefined): IconName => KIND_ICON[key ?? ''] ?? 'cube';
export const partIcon = (p: PartDef): IconName => kindIcon(partKindOf(p)?.key);
/** Druhy dílů v nabídce; měkký povrch za přepínačem `calouneni`, druh vybraného dílu (`own`) vždy. */
export const shownKinds = (own?: string) =>
  PART_KINDS.filter((k) => k.key !== 'cushion' || k.key === own || flag('calouneni'));
/** Tvary, které editor jen ukáže (mění je zatím AI). */
const READ_ONLY_SHAPE: Readonly<Record<string, string>> = {
  revolve: 'Rotace',
  tube: 'Trubka',
  loft: 'Přechod',
  cushion: 'Měkký povrch',
};
export const partShapeName = (p: PartDef) =>
  partKindOf(p)?.label ?? READ_ONLY_SHAPE[p.shape.kind] ?? `tvar ${p.shape.kind}`;
export const partKindText = (p: PartDef) => partShapeName(p).toLowerCase();

/** Typy a kusy, které šablonu používají. */
export function templateUses(m: Model, id: string) {
  const types = Object.values(m.itemTypes).filter((x) => 'custom' in x.source && x.source.custom === id);
  const ids = new Set(types.map((x) => x.id));
  return { types, items: Object.values(m.items ?? {}).filter((x) => ids.has(x.typeId)) };
}

/** Celkové míry kusu podle zkoušených hodnot: „1200 × 600 × 420“. */
export function overallText(t: CustomTemplate, e: TemplateEvaluation): string {
  const env = { x: e.envelope.w, y: e.envelope.d, z: e.envelope.h };
  return (['x', 'y', 'z'] as const)
    .map((axis) => {
      const key = sizeMeasure(t, axis);
      const v = key === undefined ? env[axis] : e.values[key];
      return num(typeof v === 'number' ? v : env[axis]);
    })
    .join(' × ');
}

export const measuresText = (t: CustomTemplate, e: TemplateEvaluation) =>
  `${count(t.params.length, 'míra', 'míry', 'měr')} · ${overallText(t, e)}`;

/** „Deska, Noha × 4, Police“ */
export function partsText(t: CustomTemplate, e: TemplateEvaluation): string {
  if (!t.parts.length) return 'zatím žádný';
  return t.parts
    .map((p) => {
      const n = solidsOf(e, p.id).length;
      return n > 1 ? `${p.name} × ${n}` : p.name;
    })
    .join(', ');
}

/** Malé písmeno na začátku; zkratka (LTD, MDF) zůstane. */
const lower = (x: string) => (/^\p{Lu}\p{Lu}/u.test(x) ? x : `${x.charAt(0).toLowerCase()}${x.slice(1)}`);

/** „Deska: dub · Nohy: ocel“ podle typu; bez typu jen skupiny. */
export function materialsText(m: Model, t: CustomTemplate): string {
  if (!t.roles.length) return 'zatím žádná skupina';
  const type = templateUses(m, t.id).types[0];
  return t.roles
    .map((r) => {
      const mat = m.materials[type?.materials[r.key] ?? '']?.name;
      return mat ? `${r.label}: ${lower(mat)}` : r.label;
    })
    .join(' · ');
}

export function rulesText(t: CustomTemplate, e: TemplateEvaluation): string {
  const [rel, checks] = [t.derived?.length ?? 0, t.checks?.length ?? 0];
  if (!rel && !checks) return 'žádné';
  const bad = e.failed.length;
  const verdict = bad
    ? count(bad, 'neplatí', 'neplatí', 'neplatí')
    : checks === 1
      ? '1 kontrola platí'
      : `${count(checks, 'kontrola', 'kontroly', 'kontrol')} platí`;
  return [rel && count(rel, 'vztah', 'vztahy', 'vztahů'), checks && verdict].filter(Boolean).join(', ');
}

const MOUNT_TEXT: Readonly<Record<string, string>> = {
  free: 'volně stojící',
  faceTop: 'na plochu',
  faceBottom: 'zespodu na plochu',
  faceSide: 'na bok',
  slot: 'do přihrádky',
  front: 'úchytka na čelo',
  tableBase: 'podnož stolu',
  shelfSupport: 'podpěra police',
  upholstery: 'čalounění desky',
};

export function itemText(t: CustomTemplate): string {
  const where = (t.mounts ?? ['free']).map((k) => MOUNT_TEXT[k] ?? k).join(', ');
  return `${FUNCTION_RULES[t.function ?? 'furniture'].label}, ${where}${t.parts.length ? `, značka ${t.markPrefix}` : ''}`;
}

const OWN_ROLES: Readonly<Record<string, string>> = { [CUT_ROLE]: 'Výřez', [VOID_ROLE]: 'Odečíst' };

export const roleLabel = (t: CustomTemplate, key: string) =>
  OWN_ROLES[key] ?? t.roles.find((r) => r.key === key)?.label ?? key;
