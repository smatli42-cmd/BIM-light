// Podrobné návody pro AI po tématech – nástroj guide {topic}. Claude Code pokyny serveru uřízne na 4 096 znacích
// (docs/STAV-ai.md, kontrola mostu 2026-12-23), proto jsou v instructions.ts jen zásady a podrobnosti se čtou, až když
// jsou potřeba. Zásady schodiště sdílí jádro s oknem AI v aplikaci (STAIR_GUIDE, K6), zásady podhledu stránka Popsat slovy (CEILING_GUIDE).
import { CEILING_GUIDE, STAIR_GUIDE, type ToolDescription } from '@bim-light/core';
import { error, type McpResult } from './result.ts';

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
  'baseCount } (nohu mounts ["leg"] cabinet.setTableLeg { part }, pod skříň a lavici cabinet.setUnderside ' +
  '{ kind: "foot" nebo "base", part }) nebo cabinet.addFitting / updateFitting { part: { template } }; náraz do dílců hlásí ' +
  'cabinet.check (partClash). Čalounění na desku (sedák, opěrák, čelo postele, dvířka, stěnový panel): ' +
  'cabinet.addFitting { kind: "upholstery", host: dílec, part: { template: "upholstery-diamonds" }, side, inset, ' +
  'cols, rows }; vlastní vzor = šablona s mounts ["upholstery"] a tvarem cushion.';

const APP_GUIDE = [
  'app_list ukáže připojené stránky; při jedné app_use bez appId. Když nic nenajde, most „volá“ (calling): dřív',
  'připojený program se do půl minuty připojí sám (počkej 20 s a zkus app_list znovu); jinak řekni uživateli, ať klikne Soubor › Připojit AI (tlačítko „volá vás“); pak app_list a app_use. Před prací app_state: fileChanged = soubor mezitím změnil někdo jiný a program má starou verzi; nejdřív to řekni uživateli. Uživatel vidí zápisy',
  'hned; celou úpravu podle jedné věty dělej v ai_batch begin … commit (jeden krok Zpět „AI: název“), během dávky',
  'jsou ruční úpravy zamčené, tak ji nenechávej otevřenou. Ověřovací smyčka po zápisu: app_capture (snímek plátna;',
  'app_view mode 3d + zoomTo, storey = jiné podlaží) a app_state (errors = nové chyby programu – oprav nebo řekni',
  'uživateli); čísla ber z stair_get / stair_check, u ostatních prvků z dotazů (command_run). Nejvýš tři kola oprav,',
  'pak stav předej uživateli. app_view, app_selection a app_editor (editor typu okna) mění jen pohled a výběr.',
  'V programu neukládáš: řekni uživateli Soubor › Uložit. Chyba disconnected = stránka se odpojila a dávka se',
  'vrátila; nic dalšího nezapisuj, dokud se nepřipojí znovu (app_list, app_use). Pak app_log (při čem program skončil) a řekni to uživateli. aborted = uživatel úpravu přerušil:',
  'zeptej se ho, jak dál. project-changed = uživatel mezitím otevřel jiný projekt a nic se nezapsalo: app_state',
  'a zeptej se ho, kde pokračovat. busy = projekt upravuje okno AI v programu.',
].join(' ');

const FILE_GUIDE = [
  'Soubor otevírej jen na výslovný pokyn (project_open pak při připojeném programu vrátí liveWarning; po project_save',
  'se program s týmž projektem sám načte – program › reloaded, jinak ať uživatel dá Soubor › Otevřít). Postup:',
  'project_open (cesta od uživatele; create + sample pro zkoušku), project_summary, ai_batch begin, zápisy a opravy',
  'podle findings, drawing_render, ai_batch commit, project_save; řekni, kde soubor je. Chyba changed-on-disk = soubor',
  'mezitím uložil někdo jiný (program, jiné okno): neukládej přes něj, zeptej se uživatele. 3D obraz jde jen',
  'v připojeném programu.',
].join(' ');

const DRAWING_GUIDE = [
  'Obrázek bez programu: drawing_render {viewId} nakreslí libovolný pohled – půdorys podlaží, řez / pohled, výkres',
  'místnosti, výkaz / legenda; u nábytku výkres kusu pieceDrawing.create (id pohledů vrátí pieceDrawing.list); path = úplná',
  'cesta .png / .svg pro uložení (existující cizí soubor jen s overwrite). Obrázkem zkontroluj tvar, čísla ber z dotazů.',
  'Výkres (list): sheet.place umístí na list půdorys, řez, výkres místnosti, výkaz i 3D pohled. Výkresy do PDF:',
  'command_run sheet.exportPdf {path: složka} – všechny, sheetIds nebo folderId; files, colors, layers. V připojeném',
  'programu bez path PDF stáhne prohlížeč uživatele. Poznámky (notes) řekni uživateli.',
].join(' ');

const SHARE_GUIDE = [
  'Přenos prvků mezi projekty: project_open zdroj, clipboard_saveFile (ids, cesta .bimmod), project_open cíl,',
  'clipboard_pasteFile (storeyId, point; nejdřív dryRun), project_save; stejné jméno typu s jiným obsahem =',
  '„Název (2)“ – řekni to uživateli. Šablony: template_list, project_newFromTemplate {path, templateId},',
  'template_saveAs {name}. Převzít nastavení (styly, typy, materiály, značky 2D, razítka, Moje atypy, předlohy podhledů, pohledy) z projektu nebo šablony:',
  'project_applyStandards {templateId | path, parts} – nejdřív dryRun a řekni, co přibude a co se přepíše (přepsaný',
  'typ mění prvky). project_templateStatus = co se změnilo v šabloně, template_update = uložit nastavení do šablony',
  '(jen se souborem). Značky 2D z DXF (ramínka, postavy, zařizovací předměty): dxf_importFile {path, inspect: true},',
  'pak s options. Zaměření geodeta (TXT, CSV, DXF) do terénu: terrain_importFile {path, inspect: true}, pak bez',
  'inspect; nejasné body dotazem terrain.surveyIssues, terénní hrany a zídky terrain.breaklines.',
].join(' ');

const PDF_GUIDE = [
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

export interface Guide {
  /** Kdy si návod přečíst – do popisu nástroje guide. */
  readonly when: string;
  readonly text: string;
}

export const GUIDES = {
  program: { when: 'práce v otevřeném programu uživatele, snímky, odpojení', text: APP_GUIDE },
  soubor: { when: 'práce se souborem .bim bez programu', text: FILE_GUIDE },
  schodiste: { when: 'schodiště a zábradlí (nástroje stair_*)', text: STAIR_GUIDE },
  nabytek: {
    when: 'vlastní nábytek ze šablony, madlo, podnož, čalounění',
    text: [ITEM_TEMPLATE_GUIDE, HANDLE_GUIDE, PART_GUIDE].join('\n'),
  },
  podhledy: { when: 'zavěšený podhled z popisu', text: CEILING_GUIDE },
  pdf: { when: 'čtení výkresu PDF a kontrola modelu proti němu (nástroje pdf_*)', text: PDF_GUIDE },
  vykresy: { when: 'obrázek pohledu, listy výkresů, export do PDF', text: DRAWING_GUIDE },
  prenos: { when: 'kopie mezi projekty, šablony, převzetí nastavení, DXF', text: SHARE_GUIDE },
} as const satisfies Record<string, Guide>;

export type GuideTopic = keyof typeof GUIDES;
export const GUIDE_TOPICS = Object.keys(GUIDES) as GuideTopic[];

export const GUIDE_TOOL = 'guide';

export const GUIDE_TOOLS: readonly ToolDescription[] = [
  {
    name: GUIDE_TOOL,
    description:
      'Návod k práci s BIM-light po tématech; přečti si ho před první prací toho druhu (jde i bez projektu). ' +
      `Témata: ${GUIDE_TOPICS.map((t) => `${t} = ${GUIDES[t].when}`).join('; ')}.`,
    inputSchema: {
      type: 'object',
      properties: { topic: { type: 'string', enum: GUIDE_TOPICS, description: 'téma návodu' } },
      required: ['topic'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{ topic: 'program' }, { topic: 'nabytek' }],
  },
];

/** Text návodu (bez obalu JSON, ať se dobře čte). */
export function guideReply(topic: unknown): McpResult {
  const g = GUIDE_TOPICS.find((t) => t === topic);
  if (!g) return error('invalid-params', `topic: povoleno ${GUIDE_TOPICS.join(' / ')}`);
  return { content: [{ type: 'text', text: GUIDES[g].text }] };
}
