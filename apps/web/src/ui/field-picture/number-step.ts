// Šipky v číselném poli (maketa panelu trámů, pravidlo 11): délka po 10 mm (Shift 100, Alt 1), úhel po 1°
// (Shift 5, Alt 0,1), počet po jedné (Shift 10). Hodnota se zaokrouhlí na násobek kroku.
export type Unit = 'mm' | '°' | '×';

const STEPS: Readonly<Record<Unit, readonly [normal: number, shift: number, alt: number]>> = {
  mm: [10, 100, 1],
  '°': [1, 5, 0.1],
  '×': [1, 10, 1],
};

export function stepValue(
  v: number,
  dir: 1 | -1,
  unit: Unit,
  mod: { readonly shift: boolean; readonly alt: boolean },
): number {
  const [normal, shift, alt] = STEPS[unit];
  const step = mod.shift ? shift : mod.alt ? alt : normal;
  // 480 + 10 = 490, ale 483 + 10 → 490 (další násobek kroku), aby šipky vedly na kulatá čísla.
  const n = v / step;
  const next = dir > 0 ? Math.floor(n + 1 + 1e-6) : Math.ceil(n - 1 - 1e-6);
  return Math.round(next * step * 1000) / 1000;
}
