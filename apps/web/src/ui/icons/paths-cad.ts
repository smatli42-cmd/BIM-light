// Sdílená sada ikon úprav 2D kresby podle ustálených zvyklostí CAD programů (pokyn uživatele 2026-12-15,
// docs/standard-rucni-kresleni.md): obrázek ukazuje výsledek úpravy tak, jak ho uživatel zná z AutoCADu,
// BricsCADu či LibreCADu (zaoblit = roh s obloukem, oříznout = odstřižený konec, odsadit = rovnoběžky…).
// Kreslené vlastní (žádné cizí cesty; LibreCAD je GPL, Autodesk chráněný). Tečky = původní tvar, který
// úprava změní. Používají ji lišty úprav všech ploch (ED1) i paleta okna Editor 2D (ED2).
// Mřížka 24 × 24, okraj 2, čára bez výplní; „Mx yh0“ = tečka (kulaté zakončení).
export const CAD_ICONS = {
  // Odsadit: oblouk a s ním soustředný odsazený oblouk (rovnoběžné křivky).
  'cad-offset': ['M3 19a9 9 0 0 1 18 0', 'M8 19a4 4 0 0 1 8 0'],
  // Zaoblit: dvě ramena spojená obloukem, tečkami původní ostrý roh.
  'cad-fillet': ['M4 21V13a8 8 0 0 1 8-8h9', 'M4 9h0', 'M4 5h0', 'M8 5h0'],
  // Zkosit: dvě ramena spojená šikmou úsečkou, tečkami původní ostrý roh.
  'cad-chamfer': ['M4 21V12l7-7h10', 'M4 8.5h0', 'M4 5h0', 'M7.5 5h0'],
  // Oříznout: hranice a čára, za hranicí odstřižený konec (tečkami).
  'cad-trim': ['M9 3v18', 'M3 12h6', 'M13 12h0', 'M16.5 12h0', 'M20 12h0'],
  // Prodloužit: čára dotažená k hranici, prodloužení tečkami a šipkou.
  'cad-extend': ['M20 3v18', 'M3 12h7', 'M13 12h0', 'M14 9l3 3-3 3'],
  // Rozdělit: čára se dvěma body a vyříznutou mezerou.
  'cad-break': ['M3 12h6', 'M15 12h6', 'M9 9v6', 'M15 9v6', 'M12 12h0'],
  // Spojit: dvě čáry spojené v uzlu do jedné křivky.
  'cad-join': ['M3 19l7-7', 'M13 11h8', 'c:11.5,11.5,1.5'],
  // Rozložit: obdélník a paprsky ven (rozpad na jednotlivé čáry).
  'cad-explode': ['r:8,8,8,8,0', 'M3 3l3 3', 'M21 3l-3 3', 'M3 21l3-3', 'M21 21l-3-3'],
  // Otočit: čtverec a kruhová šipka kolem.
  'cad-rotate': ['r:9,9,6,6,0', 'M19.5 9A8 8 0 1 0 20 14', 'M20 4v5h-5'],
  // Měřítko: malý čtverec, velký obrys a šipka zvětšení po úhlopříčce.
  'cad-scale': ['r:3,14,7,7,0', 'M3 10V3h18v18h-7', 'M10 14l8-8', 'M13 6h5v5'],
  // Protáhnout: obdélník, okno tečkami přes pravou stranu, šipka posunu.
  'cad-stretch': ['M14 8H3v8h11', 'M11 4h0', 'M21 4h0', 'M11 20h0', 'M21 20h0', 'M15 12h6', 'M19 10l2 2-2 2'],
  // Polární pole: střed a stejné prvky po kružnici.
  'cad-array-polar': [
    'M12 12h0',
    'c:12,4.5,1.8',
    'c:18.5,8.2,1.8',
    'c:18.5,15.8,1.8',
    'c:12,19.5,1.8',
    'c:5.5,15.8,1.8',
    'c:5.5,8.2,1.8',
  ],
  // Obdélníkové pole: prvky v řadách a sloupcích.
  'cad-array-grid': [
    'r:3,5,4,4,0',
    'r:10,5,4,4,0',
    'r:17,5,4,4,0',
    'r:3,15,4,4,0',
    'r:10,15,4,4,0',
    'r:17,15,4,4,0',
  ],
  // Kopírovat vlastnosti: štětec (přenese vzhled z jedné čáry na druhou).
  'cad-match': ['M15 3l6 6', 'M13 5l6 6-3 3-6-6z', 'M10 11l-6 6v4h4l6-6'],
  // Měřit: vzdálenost mezi dvěma body – kótovací čára se šipkami.
  // Měřit = šikmé pravítko s ryskami (AutoCAD MEASUREGEOM, LibreCAD) – nesmí připomínat kótu (připomínka
  // uživatele 2026-12-15: uživatel kótoval nástrojem Měřit).
  'cad-measure': [
    'M3 16L16 3l5 5L8 21z',
    'M6 13l1.5 1.5',
    'M8.5 10.5l2.5 2.5',
    'M11 8l1.5 1.5',
    'M13.5 5.5l2.5 2.5',
  ],
  // Hladiny (ED2b): tři listy nad sebou (AutoCAD Layer Properties).
  'cad-layers': ['M12 3l9 4.5-9 4.5-9-4.5z', 'M3 12l9 4.5 9-4.5', 'M3 16.5l9 4.5 9-4.5'],
  // Bod vložení bloku (ED2b): kroužek s křížem.
  'cad-base-point': ['c:12,12,4', 'M12 3v5', 'M12 16v5', 'M3 12h5', 'M16 12h5'],
} as const;
