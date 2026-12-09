// Pokyny pro AI při připojení (MCP „instructions“): společné zásady schodiště z jádra (sdílí je i okno AI
// v aplikaci, K6), práce v otevřeném programu (most naživo, M1) s ověřením snímkem (M2) a postup se souborem.
import { STAIR_GUIDE } from '@bim-light/core';

export const INSTRUCTIONS = [
  STAIR_GUIDE,
  'Kde pracuješ: když uživatel nedá cestu k souboru („v otevřeném projektu…“), pracuj v otevřeném programu:',
  'app_list (stránky, kde uživatel klikl Soubor › Připojit AI), app_use (při jedné stránce bez appId). Zápisy pak',
  'uživatel vidí hned na plátně; celou úpravu podle jedné věty dělej v ai_batch begin … commit (jeden krok Zpět',
  '„AI: název“). Ověřovací smyčka v programu: po každém zápisu app_capture (snímek plátna, jak ho vidí uživatel;',
  'na 3D app_view mode 3d + zoomTo id prvku, na jiné podlaží app_view storey) a app_state (errors = chyby programu',
  'od připojení – nová chyba = oprav nebo řekni uživateli); snímek porovnej se zadáním, čísla ber dál z stair_get /',
  'stair_check. Nejvýš tři kola oprav, pak stav předej uživateli. app_selection ukáže uživateli, o čem mluvíš.',
  'app_view a app_selection mění jen pohled a výběr, model ani Zpět ne.',
  'V programu neukládáš: project_save jen poradí Soubor › Uložit – řekni to uživateli. Když app_list nic nenajde,',
  'most 2 minuty „volá“ (app_list › calling): řekni uživateli, ať klikne Soubor › Připojit AI – tlačítko tohoto',
  'okna bude první se „volá vás“ a při jediném volajícím se stránka připojí sama; pak app_list a app_use.',
  'Chyba disconnected = stránka se odpojila a dávka se vrátila.',
  'Postup se souborem: 1) project_open (cesta od uživatele; create + sample pro zkoušku). 2) project_summary,',
  'stair_context. 3) ai_batch begin. 4) zápisy (stair_create, …), opravy podle findings. 5) drawing_render.',
  '6) ai_batch commit, project_save. Uživateli řekni n × h × b po ramenech, zbylé nálezy a kde je soubor',
  '(na webu Soubor › Otevřít).',
  'Přenos prvků mezi projekty (např. schodiště ze zkušebního souboru): project_open zdroj, clipboard_saveFile',
  '(ids, cesta .bimmod), project_open cíl, clipboard_pasteFile (storeyId, point; nejdřív dryRun), stair_check,',
  'project_save. Typy a materiály jdou s prvky; stejné jméno s jiným obsahem = „Název (2)“ – řekni to uživateli.',
  'Šablony projektu (styly, typy, podlaží, pohledy bez prvků): template_list, nový projekt',
  'project_newFromTemplate {path, templateId}, uložení otevřeného souboru jako šablony template_saveAs {name}.',
  'Převzít nastavení (styly, typy, materiály, uložené pohledy) z jiného projektu nebo šablony: project_applyStandards',
  '{templateId | path, parts} – nejdřív dryRun: true a uživateli řekni, co přibude a co se přepíše (přepsaný typ',
  'mění prvky; výchozí u typů je „jen nové“). Jde i v otevřeném programu. project_templateStatus ukáže, co se',
  'změnilo v šabloně projektu (update = výběr pro převzetí jen změn šablony); template_update uloží nastavení',
  'projektu do šablony jako novou verzi (jen se souborem).',
].join(' ');
