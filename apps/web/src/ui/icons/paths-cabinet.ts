// Ikony editoru skříně (připomínka uživatele 2026-12-11 / 6): lišta nad pohledem – dělení, obsah přihrádky,
// pant čela. Styl sady (paths.ts): mřížka 24 × 24, okraj 2, čára bez výplní; skříň = obdélník čela.
const BOX = 'r:4,3,16,18,1';

export const CABINET_ICONS = {
  // Dělení přihrádky: svisle příčkami, vodorovně pevnými policemi.
  // Dva díly (výchozí počet 2 – připomínka uživatele: ikony ukazovaly tři).
  'cab-split-cols': [BOX, 'M12 3v18'],
  'cab-split-rows': [BOX, 'M4 12h16'],
  // Obsah: nastavitelné police (s kolíčky), dvířka se značkou otevírání (čáry z rohů u pantů), zásuvky.
  // Obnovit kóty: kótovací čára se šipkou zpět.
  'cab-dims-reset': ['M4 8v8', 'M20 8v8', 'M4 12h16', 'M9 19a5 5 0 1 0-1-6', 'M8 10v3h3'],
  // Obnovit smazané dílce: korpus s čárkovanými dvířky a šipkou zpět.
  'cab-boards-restore': [BOX, 'M8 7v10', 'M16 7v2', 'M16 15v2', 'M19 13a5 5 0 1 1-1.5-3.5', 'M18 6v4h-4'],
  // Dolištování: skříň a lišty vlevo, vpravo a nahoře až ke stěně / stropu (šipky ven).
  'cab-fillers': ['r:7,7,10,14,1', 'M3 3v18', 'M21 3v18', 'M3 3h18', 'M5 12h2', 'M17 12h2', 'M12 5v2'],
  // Zdvojená deska: dvě desky těsně vedle sebe.
  'cab-double': [BOX, 'M10.5 3v18', 'M13.5 3v18', 'M10.5 12h3'],
  // Pevná police: plná deska od boku k boku (konstrukční, drží korpus).
  'cab-shelf-fixed': [BOX, 'M4 12h16', 'M4 13.5h16'],
  'cab-shelves': [BOX, 'M7 9h10', 'M7 15h10', 'M6 9h0.5', 'M6 15h0.5', 'M17.5 9h0.5', 'M17.5 15h0.5'],
  'cab-door-left': [BOX, 'M4 3l16 9-16 9'],
  'cab-door-right': [BOX, 'M20 3L4 12l16 9'],
  'cab-doors': [BOX, 'M12 3v18', 'M4 3l8 9-8 9', 'M20 3l-8 9 8 9'],
  'cab-drawers': [BOX, 'M4 9h16', 'M4 15h16', 'M10 6h4', 'M10 12h4', 'M10 18h4'],
  'cab-filler': [BOX, 'M4 8l5-5', 'M4 14l11-11', 'M4 20l16-16', 'M10 21l10-10', 'M16 21l4-4'],
  'cab-open': ['M4 21V3h16v18', 'M4 12h16', 'M2 21h20'],
  // Sloučit (šipky k sobě) a srovnat na stejné (stejné úseky).
  'cab-merge': [BOX, 'M6 12h4', 'M8 10l2 2-2 2', 'M18 12h-4', 'M16 10l-2 2 2 2'],
  'cab-equal': [BOX, 'M9.3 3v18', 'M14.7 3v18', 'M5.5 12h2.3', 'M10.8 12h2.4', 'M16.2 12h2.3'],
  // Pant čela v půdorysu: boky korpusu a čelo – přes bok, přes půl boku, mezi boky.
  'cab-overlay-full': ['M6 21V9', 'M18 21V9', 'M3 6h18'],
  'cab-overlay-half': ['M6 21V9', 'M18 21V9', 'M6 6h12', 'M3 9h6', 'M15 9h6'],
  'cab-overlay-inset': ['M5 21V5', 'M19 21V5', 'M8 7h8'],
  // Šablona: skříň s rozdělením a jiskrou (hotový začátek).
  'cab-template': [BOX, 'M12 3v18', 'M4 10h8', 'M15 7l2 2', 'M17 7l-2 2'],
  // Šatní tyč pod horní deskou s ramínkem.
  'cab-rail': [BOX, 'M6 7h12', 'M12 7v2', 'M8 13l4-4 4 4z'],
  // Úchytky na čele: madlo (svislá tyčka s patkami), knoflík, lišta po horní hraně, tlačný otvírač, žádná.
  'cab-handle-bar': [BOX, 'M15 8v8', 'M13.5 8h1.5', 'M13.5 16h1.5'],
  'cab-handle-knob': [BOX, 'c:15,12,1.6'],
  'cab-handle-edge': [BOX, 'M4 6h16', 'M7 6v-1.5h10V6'],
  'cab-handle-push': [BOX, 'M12 9v6', 'M10 13l2 2 2-2'],
  'cab-handle-none': [BOX, 'M8 9l6 6', 'M14 9l-6 6'],
  // Jen čelo: spára mezi dvojími dvířky nad sebou čárkovaně (uvnitř žádná deska).
  'cab-front-only': [BOX, 'M4 12h2', 'M9 12h2', 'M13 12h2', 'M18 12h2', 'M12 6v3', 'M12 15v3'],
  // Na plochu (atyp A1c): deska v pohledu, ukazatel na její plochu a nová kolmá deska.
  'cab-face-tool': ['r:3,4,4,16,0.5', 'M7 12h8', 'M15 17l5 5', 'M15 17h3.5', 'M15 17v3.5'],
  // Smazat: koš (tvar Lucide trash-2, licence jako u převzatých).
  trash: [
    'M3 6h18',
    'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6',
    'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
    'M10 11v6',
    'M14 11v6',
  ],
} as const;
