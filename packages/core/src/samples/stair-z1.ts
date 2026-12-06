// Zkušební schodiště Z1 (navrh-schodiste-ai-2-rozhodnuti C5): dvouramenné s mezipodestou, výška 3100,
// 18 × 172,2 × 275, šířka ramene 1000, zrcadlo 100, podesta 2100 × 1100 – stopa po zónách. Sdílí ho
// testy, scénář AI a ukázky.
export const Z1_ZONES = [
  {
    kind: 'flight',
    left: [
      { x: 0, y: 1000 },
      { x: 2200, y: 1000 },
    ],
    right: [
      { x: 0, y: 0 },
      { x: 2200, y: 0 },
    ],
  },
  {
    kind: 'landing',
    outline: [
      { x: 2200, y: 0 },
      { x: 3300, y: 0 },
      { x: 3300, y: 2100 },
      { x: 2200, y: 2100 },
    ],
  },
  {
    kind: 'flight',
    left: [
      { x: 2200, y: 1100 },
      { x: 0, y: 1100 },
    ],
    right: [
      { x: 2200, y: 2100 },
      { x: 0, y: 2100 },
    ],
  },
] as const;

/** Parametry `stair.create` pro Z1 v podlaží storeyId. */
export const z1Params = (storeyId: string) => ({
  storeyId,
  footprint: Z1_ZONES,
  height: 3100,
  division: { risers: 18 },
});
