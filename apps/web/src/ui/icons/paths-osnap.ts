// Značky úchopů F3 (AutoCAD OSNAP; standard ručního kreslení 2.19): obrázek v nabídce u F3 ukazuje značku,
// jakou CAD programy kreslí u kurzoru – čtverec konec, trojúhelník střed, kružnice střed oblouku, kosočtverec
// kvadrant, křížek průsečík, tečky prodloužení, pravý úhel kolmo, kružnice s přímkou tečna, přesýpací hodiny
// nejbližší, dva čtverce bod vložení, kružnice s křížkem uzel. Kreslené vlastní, mřížka 24 × 24, okraj 2.
export const OSNAP_ICONS = {
  'osnap-endpoint': ['r:5,5,14,14,0'],
  'osnap-midpoint': ['M12 4L20 19H4Z'],
  'osnap-center': ['c:12,12,8', 'M12 12h0'],
  'osnap-quadrant': ['M12 3l9 9-9 9-9-9Z'],
  'osnap-intersection': ['M5 5l14 14', 'M19 5L5 19'],
  'osnap-extension': ['M3 21l8-8', 'M14 10h0', 'M17 7h0', 'M20 4h0'],
  'osnap-perpendicular': ['M4 20h16', 'M8 20V5', 'M8 14h6v6'],
  'osnap-tangent': ['c:12,14,6', 'M4 8h16'],
  'osnap-nearest': ['M5 5h14L5 19h14Z'],
  'osnap-insertion': ['r:4,4,9,9,0', 'r:11,11,9,9,0'],
  'osnap-node': ['c:12,12,8', 'M7 7l10 10', 'M17 7L7 17'],
} as const;

/** Kde jsou značky použité (katalog ikon, galerie). */
export const OSNAP_ICON_CATALOG = Object.fromEntries(
  Object.keys(OSNAP_ICONS).map((n) => [n, ['panely', 'Nabídka úchopů F3 – značka úchopu'] as const]),
) as Record<keyof typeof OSNAP_ICONS, readonly ['panely', string]>;
