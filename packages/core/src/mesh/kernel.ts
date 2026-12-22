// Odečítání těles (navrh-3d-tvary 5.2, fáze B): jádro zná jen rozhraní, výpočet dodá knihovna, kterou při startu
// připojí aplikace, most k AI nebo test (načítá se asynchronně a jádro je bez prohlížeče). Bez knihovny se tvar
// neodečte a šablona to oznámí (bezpečný start, základ 35).

/** Síť pro knihovnu: souřadnice za sebou, trojice bodů a číslo plochy každého trojúhelníku. */
export interface KernelMesh {
  readonly points: Float64Array;
  readonly triangles: Uint32Array;
  /** Hrana mezi různými plochami se při zjednodušení neztratí. */
  readonly faces: Uint32Array;
}

export interface KernelResult {
  readonly points: ArrayLike<number>;
  readonly triangles: ArrayLike<number>;
  /** Ze které vstupní sítě trojúhelník je (nejdřív `adds`, pak `subs`). */
  readonly source: ArrayLike<number>;
}

export interface SolidKernel {
  /** Sjednotí `adds` a odečte od nich `subs`; prázdný výsledek nemá trojúhelníky. Neplatná síť = výjimka. */
  subtract(adds: readonly KernelMesh[], subs: readonly KernelMesh[]): KernelResult;
}

let kernel: SolidKernel | null = null;
let version = 0;
let wanted: (() => void) | null = null;

/** Připojí knihovnu (null = odpojí). Tvary spočítané předtím přestanou platit. */
export function setSolidKernel(k: SolidKernel | null): void {
  if (k === kernel) return;
  kernel = k;
  version++;
}

/** Zavolá se, když šablona odečítání potřebuje a knihovna není (aplikace ji načte až tehdy). */
export function onSolidKernelWanted(fn: (() => void) | null): void {
  wanted = fn;
}

export function solidKernel(): SolidKernel | null {
  if (!kernel) wanted?.();
  return kernel;
}

/** Číslo pro mezipaměti tvarů: změní se s knihovnou. */
export const solidKernelVersion = (): number => version;
