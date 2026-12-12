// Knihovna typů čar (ISO 128-20, ČSN 01 3420, `docs/katalog-typu-car.md`). Vzor je v mm na papíře
// (jako Revit Line Patterns a Archicad „Scale Independent“): v modelu se násobí měřítkem pohledu, takže
// čárky vypadají na výkresu v každém měřítku stejně (základ 29). Hodnoty = prvky ISO 128-20 v násobcích
// tloušťky d pro referenční d = 0,5 mm: čárka 12d = 6, mezera 3d = 1,5, dlouhá čárka 24d = 12,
// krátká čárka 6d = 3, tečka 1d = 0,5, velká mezera 18d = 9 (Rozhodl Code 1 v katalogu).

/** Prvky vzoru podle ISO 128-20 v mm na papíře (d = 0,5 mm). */
export const LINE_ELEMENT_MM = {
  dot: 0.5,
  gap: 1.5,
  shortDash: 3,
  dash: 6,
  longDash: 12,
  space: 9,
} as const;

const E = LINE_ELEMENT_MM;

export interface LineTypeDef {
  readonly id: string;
  /** Český název do nabídek. */
  readonly name: string;
  /** Číslo základního typu ISO 128-20 (01–15) nebo „odvozená“. */
  readonly iso: string;
  /** Čárka, mezera, čárka, mezera… v mm na papíře; začíná vždy čárkou (tečka = krátká čárka). [] = plná. */
  readonly pattern: readonly number[];
  /** Použití ve stavebních výkresech (ČSN 01 3420, ISO 128-23). */
  readonly use: string;
}

/** Ids typů čar. První čtyři jsou původní (data projektů zůstávají platná bez migrace). */
export const LINE_TYPES = [
  'solid',
  'dashed',
  'dotted',
  'dash-dot',
  'dashed-short',
  'dashed-fine',
  'dashed-long',
  'dashed-spaced',
  'dash-dot-short',
  'long-short-dash',
  'dash-double-dot',
  'dash-double-dot-fine',
] as const;

export type LineType = (typeof LINE_TYPES)[number];

export const LINE_TYPE_LIBRARY: Readonly<Record<LineType, LineTypeDef>> = {
  solid: { id: 'solid', name: 'plná', iso: '01', pattern: [], use: 'viditelné hrany, obrysy, kóty, šrafy' },
  dashed: {
    id: 'dashed',
    name: 'čárkovaná',
    iso: '02',
    pattern: [E.dash, E.gap],
    use: 'skryté hrany, konstrukce nad rovinou řezu, bourání',
  },
  'dashed-short': {
    id: 'dashed-short',
    name: 'čárkovaná krátká',
    iso: 'odvozená z 02',
    pattern: [E.shortDash, E.gap],
    use: 'skryté hrany drobných prvků (kování, otevírání v pohledu)',
  },
  'dashed-fine': {
    id: 'dashed-fine',
    name: 'čárkovaná drobná',
    iso: 'odvozená z 02',
    // Pětina krátké čárky a mezery: v 1 : 50 ~24 čárek přes okno 1,2 m jako vzor uživatele 2026-12-10.
    pattern: [E.shortDash / 5, E.gap / 5],
    use: 'otevírání okna v půdorysu, drobné značky v malém měřítku',
  },
  'dashed-long': {
    id: 'dashed-long',
    name: 'čárkovaná dlouhá',
    iso: 'odvozená z 02',
    pattern: [E.longDash, E.gap * 2],
    use: 'dlouhé skryté hrany ve velkém měřítku (základy, sítě)',
  },
  'dashed-spaced': {
    id: 'dashed-spaced',
    name: 'čárkovaná řídká',
    iso: '03',
    pattern: [E.dash, E.space],
    use: 'čáry výplně a orientační hranice (ISO 128-20 typ 03)',
  },
  'dash-dot': {
    id: 'dash-dot',
    name: 'čerchovaná',
    iso: '04',
    pattern: [E.longDash, E.gap, E.dot, E.gap],
    use: 'osy, roviny souměrnosti, stopa roviny řezu (tenká), konce řezu tlustě',
  },
  'dash-dot-short': {
    id: 'dash-dot-short',
    name: 'čerchovaná krátká',
    iso: '10',
    pattern: [E.dash, E.gap, E.dot, E.gap],
    use: 'osy malých prvků (otvory, sloupky) v malém měřítku',
  },
  'long-short-dash': {
    id: 'long-short-dash',
    name: 'čerchovaná s čárkou',
    iso: '08',
    pattern: [E.longDash, E.gap, E.shortDash, E.gap],
    use: 'osy ve výkresech konstrukcí, kde tečka zaniká (ISO 128-20 typ 08)',
  },
  'dash-double-dot': {
    id: 'dash-double-dot',
    name: 'dvojčerchovaná',
    iso: '05',
    pattern: [E.longDash, E.gap, E.dot, E.gap, E.dot, E.gap],
    use: 'hranice pozemku, obrysy přilehlých částí, krajní polohy pohyblivých částí',
  },
  'dash-double-dot-fine': {
    id: 'dash-double-dot-fine',
    name: 'dvojčerchovaná drobná',
    iso: 'odvozená z 05',
    // Čtvrtina čárky a třetina mezery dvojčerchované (připomínka uživatele 2026-12-12 „moc velká“, jako
    // čárkovaná drobná): v 1 : 50 ~ čtyři periody přes okno 1,2 m místo jedné.
    pattern: [E.longDash / 4, E.gap / 3, E.dot / 2, E.gap / 3, E.dot / 2, E.gap / 3],
    use: 'konstrukce nad rovinou řezu (výchozí položka „Nad rovinou řezu“), střešní okna v půdorysu',
  },
  dotted: {
    id: 'dotted',
    name: 'tečkovaná',
    iso: '07',
    pattern: [E.dot, E.gap],
    use: 'části před rovinou řezu (ISO 128-23), pomocné a orientační čáry',
  },
};

/** Definice typu čáry; neznámé id (starší data, cizí import) = plná. */
export function lineTypeDef(id: string): LineTypeDef {
  return (LINE_TYPE_LIBRARY as Record<string, LineTypeDef>)[id] ?? LINE_TYPE_LIBRARY.solid;
}
