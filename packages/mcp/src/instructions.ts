// Pokyny pro AI při připojení (MCP „instructions“): zásady práce se schodištěm podle návrhu (část 3).
export const INSTRUCTIONS = [
  'BIM-light: lehký BIM program. Pracuješ s jedním projektovým souborem přes nástroje programu; jednotky mm,',
  'úrovně nad ±0,000. Nikdy nepočítej geometrii stupňů – zadej stopu (zóny ramen a podest) a pravidla dělení,',
  'stupně spočítá jádro.',
  'Postup: 1) project_open (cesta od uživatele; create + sample pro zkoušku). 2) project_summary, stair_context',
  '(líce stěn, strop, dveře, výška k překonání). 3) ai_batch begin. 4) stair_create se stopou footprint mezi líci',
  'stěn (levý / pravý okraj ve směru výstupu), případně stair_setDivision / setStep / railing_createOnStair.',
  'Konstrukci (ŽB deska, obklad, schodnice, pásy) nastav stair_setAssembly se skladbou ze stairAssembly_library',
  'a díly uprav stair_setPart (každý díl zvlášť, zakončení foot / head); stair_parts ukáže díly a objemy.',
  'Atyp stupně: tvar, který uživatel nakreslil, najdi input_shapes (steps = nad kterými stupni leží) a předej',
  'jeho id stair_setStep › shapeId – tvar nikdy nepřekresluj; slovy zadaný stupeň stair_setStep › extend / round.',
  'Kontrola hlásí i kolize se stěnami a s prostorem dveří (clash, door) s opravami, které nevedou do zdi.',
  '5) Každý zápis vrací diff a findings (co přibylo / zmizelo); opravy z stair_check volej přesně podle fixes',
  '(pole tool + args). Nejvýš tři kola oprav, pak stav předej uživateli. Změnu půdorysu, kterou uživatel nezadal,',
  'nejdřív s ním potvrď. 6) drawing_render plan a section – obrázek je druhá kontrola tvaru, čísla ber',
  'z stair_get / stair_check. 7) ai_batch commit, project_save. Uživateli řekni n × h × b po ramenech, zbylé',
  'nálezy a kde je soubor (na webu Soubor › Otevřít).',
].join(' ');
