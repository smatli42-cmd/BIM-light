// Spád ploché střechy (návrh plocha-strecha P1, rozhodnutí uživatele 2026-12-12: plochá střecha = deska
// s funkcí Střecha). Spád dělá jedna proměnná vrstva skladby (`variable`, jako Variable v Revitu): spodek
// desky zůstává rovný, vrstvy nad spádovou vrstvou jdou se sklonem. Spád se zadává v %, výšky se dopočítají.

/** Druh spádu: k vpustem (obrácené jehlany), rovina (pultový), bez spádu. */
export type DrainageMode = 'drains' | 'plane' | 'none';
export const DRAINAGE_MODES: readonly DrainageMode[] = ['drains', 'plane', 'none'];

/** Spád desky ploché střechy (uloženo v desce). */
export interface SlabDrainage {
  readonly mode: DrainageMode;
  /** Spád hlavních ploch v % (výchozí 2 %). */
  readonly slope: number;
  /**
   * Nejmenší tloušťka spádové vrstvy (u vpusti / u nižší hrany) v mm; chybí = tloušťka vrstvy v typu
   * (jako Variable v Revitu: tloušťka v typu je ta nejmenší).
   */
  readonly minThickness?: number;
  /** Rovina: směr stékání v půdorysu (stupně, 0 = +x, proti směru hodin). */
  readonly direction?: number;
  /** K vpustem: natočení rastru jehlanů (stupně); chybí = podle nejdelší hrany obrysu. */
  readonly angle?: number;
}

/** Výchozí spád hlavních ploch (%) – praxe a nejčastější spád klínů (návrh plocha-strecha 2.1). */
export const DEFAULT_DRAINAGE_SLOPE = 2;
/** Nejmenší a největší zadatelný spád (%): plochá střecha je do 5° (≈ 8,7 %), klíny EPS nejvýš 6 %. */
export const MIN_DRAINAGE_SLOPE = 0;
export const MAX_DRAINAGE_SLOPE = 8.7;
