// Pokyny pro AI při připojení (MCP „instructions“): společné zásady schodiště z jádra (sdílí je i okno AI
// v aplikaci, K6) a postup mostu – soubor, dávka, uložení.
import { STAIR_GUIDE } from '@bim-light/core';

export const INSTRUCTIONS = [
  STAIR_GUIDE,
  'Postup mostu: 1) project_open (cesta od uživatele; create + sample pro zkoušku). 2) project_summary,',
  'stair_context. 3) ai_batch begin. 4) zápisy (stair_create, …), opravy podle findings. 5) drawing_render.',
  '6) ai_batch commit, project_save. Uživateli řekni n × h × b po ramenech, zbylé nálezy a kde je soubor',
  '(na webu Soubor › Otevřít).',
  'Přenos prvků mezi projekty (např. schodiště ze zkušebního souboru): project_open zdroj, clipboard_saveFile',
  '(ids, cesta .bimmod), project_open cíl, clipboard_pasteFile (storeyId, point; nejdřív dryRun), stair_check,',
  'project_save. Typy a materiály jdou s prvky; stejné jméno s jiným obsahem = „Název (2)“ – řekni to uživateli.',
].join(' ');
