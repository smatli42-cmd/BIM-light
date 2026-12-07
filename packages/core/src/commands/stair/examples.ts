// Příklady volání stair.create pro AI (etapa K0, navrh-schodiste-2 část 3: „popis nástroje nese 2–3 příklady
// volání“). Vyčleněno z create.ts (základ 33). Id jsou zástupná; okraje ramene ve směru výstupu.
export const STAIR_CREATE_EXAMPLES: readonly Readonly<Record<string, unknown>>[] = [
  {
    storeyId: 'STOREY_ID',
    footprint: [
      {
        kind: 'flight',
        left: [
          { x: 0, y: 300 },
          { x: 0, y: 4900 },
        ],
        right: [
          { x: 1000, y: 300 },
          { x: 1000, y: 4900 },
        ],
      },
    ],
  },
  {
    storeyId: 'STOREY_ID',
    footprint: [
      {
        kind: 'flight',
        left: [
          { x: 0, y: 300 },
          { x: 0, y: 2500 },
        ],
        right: [
          { x: 1000, y: 300 },
          { x: 1000, y: 2500 },
        ],
      },
      {
        kind: 'landing',
        outline: [
          { x: 0, y: 2500 },
          { x: 2100, y: 2500 },
          { x: 2100, y: 3600 },
          { x: 0, y: 3600 },
        ],
      },
      {
        kind: 'flight',
        left: [
          { x: 2100, y: 2500 },
          { x: 2100, y: 300 },
        ],
        right: [
          { x: 1100, y: 2500 },
          { x: 1100, y: 300 },
        ],
      },
    ],
    division: { risers: 18 },
    railings: 'right',
  },
  {
    storeyId: 'STOREY_ID',
    points: [
      { x: 500, y: 300 },
      { x: 500, y: 4900 },
    ],
    width: 1000,
    lineAt: 'center',
  },
];
