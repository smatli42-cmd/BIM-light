// Odhad šířky textu popisky: jádro písmo nezná, úzké a široké znaky proto počítá zvlášť (rezerva pro širší písmo).

/** Šířka znaků v násobcích výšky písma (výška = verzálka). */
const CHAR = { narrow: 0.4, wide: 1.2, normal: 0.8 } as const;
export function composedWidth(text: string, height: number): number {
  let w = 0;
  for (const c of text)
    w += ".,:;'il|I ".includes(c) ? CHAR.narrow : 'MWmw%'.includes(c) ? CHAR.wide : CHAR.normal;
  return w * height;
}
