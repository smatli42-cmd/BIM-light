// Ikony úprav 2D kresby (ED1, docs/STAV-editor-2d.md): styl sady (paths.ts) – mřížka 24 × 24, okraj 2, čára
// bez výplní. Kreslí výsledek úpravy (roh se zaoblením, zkosení, rozložená křivka…).
export const DRAFT_EDIT_ICONS = {
  // Zaoblit: dvě ramena a oblouk v rohu.
  fillet: ['M4 20V12a8 8 0 0 1 8-8h8'],
  // Zkosit: dvě ramena a šikmá úsečka v rohu.
  chamfer: ['M4 20V10l6-6h10'],
  // Rozdělit: čára se dvěma kusy a mezerou s body.
  'draft-break': ['M3 12h6', 'M15 12h6', 'c:9,12,1.2', 'c:15,12,1.2'],
  // Rozložit: obdélník rozpadlý na čtyři odsunuté čáry.
  explode: ['M6 3h12', 'M6 21h12', 'M3 6v12', 'M21 6v12'],
  // Protáhnout: obdélník, čárkované okno přes pravou stranu a šipka.
  stretch: ['M3 7h10', 'M3 17h10', 'M3 7v10', 'M13 4h8v16h-8', 'M15 12h6', 'M19 10l2 2-2 2'],
  // Polární pole: střed a body po kružnici.
  'array-polar': [
    'c:12,12,1.2',
    'c:12,4,1.5',
    'c:19,8,1.5',
    'c:19,16,1.5',
    'c:12,20,1.5',
    'c:5,16,1.5',
    'c:5,8,1.5',
  ],
  // Mřížka: šest čtverečků v řadách a sloupcích.
  'array-grid': [
    'r:3,5,4,4,0',
    'r:10,5,4,4,0',
    'r:17,5,4,4,0',
    'r:3,15,4,4,0',
    'r:10,15,4,4,0',
    'r:17,15,4,4,0',
  ],
  // Kopírovat vlastnosti: kapátko (pipeta).
  'match-props': ['M14 4l6 6', 'M17 3l4 4-3 3-4-4z', 'M15 9l-9 9-3 1 1-3 9-9'],
  // Měřit: pravítko s dílky.
  measure: ['M3 16L16 3l5 5L8 21z', 'M7 12l2 2', 'M10 9l2 2', 'M13 6l2 2'],
} as const;
