// Pokyny pro AI při připojení (MCP „instructions“): společné zásady schodiště z jádra (sdílí je i okno AI
// v aplikaci, K6), obecný přístup k registru (command_find / command_run, 2026-12-09), práce v otevřeném
// programu (most naživo, M1) s ověřením snímkem (M2) a postup se souborem. Drž je krátké.
import { STAIR_GUIDE } from '@bim-light/core';

/** Vlastní kus nábytku ze šablony (navrh-p2b-sablony 6.3, PS5) – hlídá ho ps5.test.ts. */
export const ITEM_TEMPLATE_GUIDE =
  'Vlastní kus nábytku (stolek, police, doplněk podle popisu): command_run itemTemplate.language (jazyk ' +
  'šablon a vzor) → itemTemplate.evaluate {definition} (issues s cestou a návrhem opravy) → itemTemplate.flex ' +
  '(zkouška rozsahů) → ai_batch begin → itemTemplate.create → item.place {template, storeyId, point} → ' +
  'app_capture → commit. Tvar desky z výkresu: contour = { "$sheet": … } v dílu extrusion (osa z, fit exact). ' +
  'Nejvýš tři kola oprav, pak stav předej uživateli. Z fotky míry nevymýšlej – zeptej se na ně.';

/** Vlastní madlo ze šablony (STAV-p2b KOV, pokyn uživatele 2026-12-19) – hlídá ho handle-guide.test.ts. */
export const HANDLE_GUIDE =
  'Vlastní madlo (oblé třmenové, profil, knopek podle popisu): šablona s mounts ["front"] a function ' +
  '"hardware" (vzor itemTemplate.language › frontHandle; osy x = šířka, y = délka po čele, z = odstup od ' +
  'čela) → itemTemplate.evaluate → ai_batch begin → itemTemplate.create → cabinet.setSpace (nebo ' +
  'cabinet.setFront) { handle: { template: id šablony } } – typ se najde nebo založí sám → poloha ' +
  'cabinet.setHandle (orient, place, side, edge) → app_capture → commit. Poznámku „větší než čelo“ ' +
  'řekni uživateli. Madlo se nevkládá přes item.place.';

/** Vlastní podnož stolu a podpěra police (STAV-tvary-3d D). */
export const PART_GUIDE =
  'Vlastní podnož stolu nebo podpěra police z 3D předmětu: cabinet.partTemplates vypíše hotové i vzorové (rám X, ' +
  'lichoběžníkový rám, ohýbaná konzole); novou slož podle itemTemplate.language › furnitureParts (mounts ' +
  '["tableBase"] / ["shelfSupport"], takes = převzaté míry) → cabinet.setTable { basePart: { template }, ' +
  'baseCount } nebo cabinet.addFitting / updateFitting { part: { template } }; náraz do dílců hlásí ' +
  'cabinet.check (partClash). Čalounění na desku (sedák, opěrák, čelo postele, dvířka, stěnový panel): ' +
  'cabinet.addFitting { kind: "upholstery", host: dílec, part: { template: "upholstery-diamonds" }, side, inset, ' +
  'cols, rows }; vlastní vzor = šablona s mounts ["upholstery"] a tvarem cushion.';

/** Obecný přístup k registru – hlídá ho test mostu (command-tools.test.ts). */
export const REGISTRY_GUIDE =
  'Na cokoli mimo schodiště (stěny, desky, podlaží, místnosti, okna a dveře, střechy, kóty, pohledy…) použij ' +
  'command_find (najde příkaz a jeho parametry) a command_run (spustí ho; kontrola parametrů, diff, findings, ' +
  'dryRun jako ostatní zápisy). Soubor .bim nikdy nepřepisuj jako text – každá změna modelu jde přes nástroje.';

export const INSTRUCTIONS = [
  STAIR_GUIDE,
  REGISTRY_GUIDE,
  ITEM_TEMPLATE_GUIDE,
  HANDLE_GUIDE,
  PART_GUIDE,
  'Kde pracuješ: je-li program připojený (app_list › apps), pracuj v něm (app_use; při jedné stránce bez appId).',
  'Soubor otevírej jen na výslovný pokyn (project_open pak vrátí liveWarning; po project_save se program s týmž',
  'projektem sám načte – program › reloaded, jinak ať uživatel dá Soubor › Otevřít). Když app_list nic nenajde,',
  'most 2 minuty „volá“ (calling): řekni uživateli, ať klikne Soubor › Připojit AI (tlačítko „volá vás“); pak',
  'app_list a app_use. V programu uživatel vidí zápisy hned; celou úpravu podle jedné věty dělej v ai_batch',
  'begin … commit (jeden krok Zpět „AI: název“). Ověřovací smyčka po zápisu: app_capture (snímek plátna;',
  'app_view mode 3d + zoomTo, storey = jiné podlaží) a app_state (errors = nové chyby programu – oprav nebo řekni',
  'uživateli); čísla ber z stair_get / stair_check, u ostatních prvků z dotazů (command_run). Nejvýš tři kola',
  'oprav, pak stav předej uživateli. app_view, app_selection a app_editor (editor typu okna) mění jen pohled a výběr. V programu neukládáš:',
  'project_save poradí Soubor › Uložit. Chyba disconnected = stránka se odpojila a dávka se vrátila.',
  'Se souborem: project_open (cesta od uživatele; create + sample pro zkoušku), project_summary, ai_batch begin,',
  'zápisy a opravy podle findings, drawing_render, ai_batch commit, project_save; řekni, kde soubor je.',
  'Značky 2D z DXF (ramínka, postavy, zařizovací předměty): dxf_importFile {path, inspect: true}, pak s options.',
  'Přenos prvků mezi projekty: project_open zdroj, clipboard_saveFile (ids, cesta .bimmod), project_open cíl,',
  'clipboard_pasteFile (storeyId, point; nejdřív dryRun), project_save; stejné jméno typu s jiným obsahem =',
  '„Název (2)“ – řekni to uživateli. Šablony: template_list, project_newFromTemplate {path, templateId},',
  'template_saveAs {name}. Převzít nastavení (styly, typy, materiály, pohledy) z projektu nebo šablony:',
  'project_applyStandards {templateId | path, parts} – nejdřív dryRun a řekni, co přibude a co se přepíše',
  '(přepsaný typ mění prvky). project_templateStatus = co se změnilo v šabloně, template_update = uložit',
  'nastavení do šablony (jen se souborem).',
  'Obrázek bez programu: drawing_render {viewId} nakreslí libovolný pohled – půdorys podlaží, řez / pohled,',
  'výkres místnosti, výkaz / legenda; u nábytku pohledy z cabinet.createDrawingViews (id vrátí cabinet.drawing);',
  'path = úplná cesta .png / .svg pro uložení. Obrázkem zkontroluj tvar, čísla ber z dotazů.',
  'Výkresy do PDF: command_run sheet.exportPdf {path: složka} – všechny, sheetIds nebo folderId; files, colors,',
  'layers. V připojeném programu bez path PDF stáhne prohlížeč uživatele. Poznámky (notes) řekni uživateli.',
  'Výkres PDF od uživatele (podklad, např. nábytek): pdf_open {path} vrátí hladiny, oblasti R1… (půdorys,',
  'pohled, řez, razítko) s měřítkem („1:25 z kót · 12 souhlasí“) a zprávu čištění; pdf_dims {region} ukáže',
  'kóty, ověření měřítkem (odchylka do 1 % nebo 5 mm), kandidáty měřítka s důkazy a otázky; měřítko volíš ty',
  '(frame {scale, origin} v pdf_dims i pdf_query převede mm papíru na skutečné mm). pdf_query vybere čáry,',
  'oblouky a texty (region, layers, colors, kinds); pdf_render ukáže výřez (highlight = id). Stav rovnou a',
  'tabulku „co jsem přečetl“ (měřítko, rozměry, oblouky, díly) ukaž s výsledkem; ptej se jen na nejasné:',
  'kóta nesouhlasí, chybí pohled, nečitelný text.',
  'Tvar z výkresu: pdf_outlines {region, at | id} vrátí uzavřené obrysy (body, bulges, oblouky R); pdf_facts',
  'najde tloušťky (rovnoběžky), řady (lamely: počet, rozteč), legendu a vazby pohled ↔ půdorys ↔ řez. Obrys',
  'do příkazu dej odkazem: contour = { "$sheet": {sheet, region, outline | at, frame} } – most ho nahradí body',
  'a v odpovědi vrátí resolved. Po stavbě kontrola: pdf_compare {sheet, region, elementIds, view} (view',
  'plan / front / left… podle oblasti) – pairs s maxDev v mm, worst slovy, move = o kolik díl posunout,',
  'missing / extra s at; opravuj příkazy (např. cabinet.setBoard), nejvýš tři kola, cíl ≤ 5 mm, pak stav a',
  'zbylé odchylky předej uživateli. pdf_overlay se stejnými parametry ukáže výřez PDF s očíslovanými díly',
  'modelu (zelená sedí, červená ne) – projdi ho po dílech. verdict unverified (selhání, 0 párů) není shoda:',
  'řekni „neověřeno“ s důvodem, nikdy „odpovídá“ jen podle celkového snímku.',
  'Čtení výkresu: každý díl ověř ze dvou pohledů (půdorys + řez nebo pohled) – tvar, polohu i počet. Když',
  'detail nesouhlasí s celkem (jiný počet přihrádek, rozměr), rozpor uživateli nahlas a přednost má řez',
  'a celkový výkres, ne detail; nikdy nevybírej mlčky. Tvar zaoblený v jednom pohledu a rovný v jiném',
  '(zaoblení jen na koncích) je soubor samostatných dílů (bočnice se zaoblením + rovný plech), ne jeden',
  'profil po dráze.',
].join(' ');
