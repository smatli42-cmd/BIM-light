// Číslo kóty z textu (navrh-pdf-podklad 4.4, PM2): „1 220“, „1.220“, „12,5“, „R60“, „Ø 32“. Značky („01“),
// výšky („+0,450“), měřítka („1:25“) a věty („výška stolu 750 mm“) kótou nejsou.

export type RefDimKind = 'linear' | 'radius' | 'diameter';

export interface RefDimNumber {
  readonly value: number;
  readonly kind: RefDimKind;
}

/** Číslo z textu kóty; null = text není číslo kóty. */
export function parseDimNumber(str: string): RefDimNumber | null {
  let s = str.replace(/\s+/g, '');
  let kind: RefDimKind = 'linear';
  if (/^R\d/i.test(s)) [kind, s] = ['radius', s.slice(1)];
  else if (/^[Ø⌀]/.test(s)) [kind, s] = ['diameter', s.slice(1)];
  if (!/^\d[\d.,]*$/.test(s) || /^0\d/.test(s)) return null;
  // Tečka mezi trojicemi číslic odděluje tisíce, čárka je desetinná.
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const value = Number(s);
  return value > 0 ? { value, kind } : null;
}
