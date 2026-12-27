// Řady skříněk vkládané najednou (assembly.createRow): výchozí míry a rozdělení délky na skříňky.

export type CabinetRowKind = 'kitchen' | 'wardrobe';

/** Přesah desky nové linky vpředu: korpus 560 + dvířka 18 + 22 = deska 600 (navrh-linka-spotrebice 3). */
export const KITCHEN_OVERHANG = 22;

/** Výchozí míry: height = výška pracovní desky linky, u šatní stěny výška skříní. */
export const ROW_KINDS: Readonly<
  Record<CabinetRowKind, { name: string; width: number; depth: number; height: number }>
> = {
  kitchen: { name: 'Kuchyňská linka', width: 3000, depth: 578, height: 900 },
  wardrobe: { name: 'Šatní stěna', width: 3000, depth: 600, height: 2200 },
};

const KITCHEN = 600;
/** Užší skříňka se v kuchyni nedělá; menší zbytek se rozdělí mezi poslední dvě. */
const NARROW = 300;
const WARDROBE = 1000;

/** Šířky skříněk zleva: linka po 600 mm a zbytek na konci, šatní stěna stejné díly kolem 1 000 mm. */
export function rowWidths(kind: CabinetRowKind, width: number): number[] {
  if (kind === 'wardrobe') return even(width, Math.max(1, Math.round(width / WARDROBE)));
  const n = Math.floor(width / KITCHEN);
  const rest = width - n * KITCHEN;
  const full = (k: number) => Array.from({ length: k }, () => KITCHEN);
  if (!n) return [width];
  if (!rest) return full(n);
  return rest >= NARROW ? [...full(n), rest] : [...full(n - 1), ...even(KITCHEN + rest, 2)];
}

/** Stejné díly na celé milimetry, zbytek dostane poslední. */
function even(width: number, n: number): number[] {
  const w = Math.floor(width / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? width - w * (n - 1) : w));
}
