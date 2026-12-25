// Vlastní šablona jako díl nábytku (STAV-tvary-3d D): úchytka čela, podnož stolu, podpěra police, čalounění desky. K čemu předmět
// slouží, říká jeho jediné uložení (čalounění smí mít i uložení samostatného předmětu); `takes` určuje, které míry díl převezme od stolu nebo police (ostatní drží
// pevné, jako natažení komponenty v Archicadu). Kus se nevkládá – typ dílu vybírá nábytek.
import type { ItemParams } from '../item/types.ts';
import { MESH_SHAPE_KINDS, VOID_ROLE, type CustomTemplateDef, type TemplateTakes } from './custom-types.ts';
import type { FormulaIssue } from './formula/ast.ts';
import { didYouMean } from './formula/names.ts';
import type { ParamDef } from './measures.ts';

export const PART_MOUNTS = ['front', 'tableBase', 'shelfSupport', 'upholstery'] as const;
export type PartMount = (typeof PART_MOUNTS)[number];
export const PART_MOUNT_NAMES: Readonly<Record<PartMount, string>> = {
  front: 'úchytka čela',
  tableBase: 'podnož stolu',
  shelfSupport: 'podpěra police',
  upholstery: 'čalounění desky',
};
const isPartMount = (k: string): k is PartMount => (PART_MOUNTS as readonly string[]).includes(k);

/** Rozměr nábytku, který díl může převzít. */
export const TAKE_SIDES = ['width', 'depth', 'height'] as const;
export type TakeSide = (typeof TAKE_SIDES)[number];
export const TAKE_NAMES: Readonly<Record<TakeSide, string>> = {
  width: 'šířka',
  depth: 'hloubka',
  height: 'výška',
};
/** Co který díl může převzít (úchytka nic, podpěra hloubku police, čalounění plochu desky a zadanou tloušťku). */
export const TAKES_OF: Readonly<Record<PartMount, readonly TakeSide[]>> = {
  front: [],
  tableBase: TAKE_SIDES,
  shelfSupport: ['depth'],
  upholstery: TAKE_SIDES,
};

/** K čemu šablona slouží jako díl nábytku; null = samostatný předmět. */
export const partMountOf = (d: Pick<CustomTemplateDef, 'mounts'>): PartMount | null =>
  d.mounts?.find(isPartMount) ?? null;

/** Míra, kterou jde převzít: délka v mm bez voleb. */
export const isTakeable = (p: ParamDef): boolean => p.unit === 'mm' && !p.options;

const GUESS: Readonly<Record<TakeSide, readonly string[]>> = {
  width: ['sirka', 'width'],
  depth: ['hloubka', 'depth', 'vylozeni'],
  height: ['vyska', 'height'],
};
/** Tloušťka čalounění podle názvu míry; nová šablona ji má jako hloubku. */
const GUESS_THICKNESS = ['pena', 'tloustka peny', 'tloustka', 'hloubka'];
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

/** Převzaté míry: zapsané v šabloně, jinak podle názvu míry (šířka, hloubka / vyložení, výška). */
export function takesOf(d: Pick<CustomTemplateDef, 'mounts' | 'takes' | 'params'>): TemplateTakes {
  const mount = partMountOf(d);
  if (!mount) return {};
  if (d.takes) return d.takes;
  const named = (side: TakeSide) => {
    const soft = mount === 'upholstery' && side === 'depth';
    const find = (names: readonly string[]) =>
      d.params.find((p) => isTakeable(p) && [p.key, p.label].some((x) => names.includes(plain(x))))?.key;
    // Tloušťka pěny má přednost před tloušťkou podkladu i hloubkou předmětu.
    return soft ? GUESS_THICKNESS.map((x) => find([x])).find(Boolean) : find(GUESS[side]);
  };
  return Object.fromEntries(
    TAKES_OF[mount].flatMap((side) => {
      const key = named(side);
      return key ? [[side, key]] : [];
    }),
  );
}

/** Míry dílu pro prostor `want`: převzaté podle nábytku v mezích a kroku (dolů) míry, ostatní beze změny. */
export function fitTakes(
  d: CustomTemplateDef,
  p: ItemParams,
  want: Partial<Record<TakeSide, number>>,
): ItemParams {
  const takes = takesOf(d);
  const out: Record<string, ItemParams[string]> = { ...p };
  for (const side of TAKE_SIDES) {
    const [key, v] = [takes[side], want[side]];
    const def = d.params.find((x) => x.key === key);
    if (!def || v === undefined) continue;
    const step = def.step ? Math.floor(v / def.step + 1e-6) * def.step : v;
    out[def.key] = Math.min(def.max ?? Infinity, Math.max(def.min ?? -Infinity, step));
  }
  return out;
}

function takesIssues(d: CustomTemplateDef, mount: PartMount | null): FormulaIssue[] {
  const t = d.takes as Record<string, unknown> | undefined;
  if (t === undefined) return [];
  if (!mount)
    return [
      {
        path: 'takes',
        message:
          'převzaté míry má jen podnož stolu (tableBase), podpěra (shelfSupport) a čalounění (upholstery)',
      },
    ];
  const allowed: readonly string[] = TAKES_OF[mount];
  const params = d.params ?? [];
  const known = params.filter(isTakeable).map((p) => p.key);
  const out: FormulaIssue[] = [];
  for (const [k, v] of Object.entries(t)) {
    const path = `takes.${k}`;
    if (k === 'count' && mount === 'tableBase') {
      if (v !== 1 && v !== 2) out.push({ path, message: 'počet podnoží je 1 nebo 2' });
    } else if (!allowed.includes(k))
      out.push({
        path,
        message: `${PART_MOUNT_NAMES[mount]} tohle nepřebírá (jen ${allowed.join(', ') || 'nic'})`,
      });
    else if (typeof v !== 'string' || !known.includes(v))
      out.push({ path, message: `míra „${String(v)}“ v mm v šabloně není${didYouMean(String(v), known)}` });
  }
  const used = allowed.map((k) => t[k]).filter(Boolean);
  if (new Set(used).size !== used.length)
    out.push({ path: 'takes', message: 'jedna míra nemůže převzít dva rozměry' });
  return out;
}

/** Úchytku čela otáčí skříň z hranolů – sítě a odečítání zatím neumí (KOV). */
const frontShapeIssues = (d: CustomTemplateDef): FormulaIssue[] =>
  (d.parts ?? []).flatMap((p, i) => [
    ...(p.role === VOID_ROLE
      ? [{ path: `parts[${i}].role`, message: 'úchytka čela zatím odečítání dílů neumí' }]
      : []),
    ...(MESH_SHAPE_KINDS.includes(p.shape?.kind)
      ? [
          {
            path: `parts[${i}].shape.kind`,
            message:
              'úchytka čela zatím rotaci a trubku neumí (ani přechod) – použij válec nebo profil po dráze (pathProfile)',
          },
        ]
      : []),
  ]);

/** Díl nábytku (KOV, Rozhodl Code KOV 2; D): jediné uložení, funkce kování, platné převzaté míry. */
export function furniturePartIssues(d: CustomTemplateDef): FormulaIssue[] {
  const mount = partMountOf(d);
  const out = takesIssues(d, mount);
  if (!mount) return out;
  const name = PART_MOUNT_NAMES[mount];
  // Čalounění smí být i samostatný předmět (STAV-nabytek-atyp / panel 1): panel drží na jakékoli ploše.
  if (mount === 'upholstery') return out;
  if ((d.mounts ?? []).length > 1)
    out.push({ path: 'mounts', message: `${name} má jen uložení „${mount}“ – ostatní uložení odeber` });
  if (d.function !== 'hardware')
    out.push({ path: 'function', message: `${name} (uložení „${mount}“) má funkci „hardware“ (kování)` });
  return mount === 'front' ? [...out, ...frontShapeIssues(d)] : out;
}
