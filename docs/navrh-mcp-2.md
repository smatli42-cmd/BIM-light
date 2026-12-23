# Návrh – most k AI 2: co dál po kontrole z 2026-12-23

Stav: **návrh, nic z toho není naprogramované.** Vychází z kontroly mostu (`packages/mcp`, `STAV-ai.md › Kontrola
mostu 2026-12-23`). Opravené chyby tu nejsou. Pracnost = odhad jedné session Claude Code. Limity klienta jsou
z dokumentace Claude Code ([MCP](https://code.claude.com/docs/en/mcp)), specifikace z
[modelcontextprotocol.io](https://modelcontextprotocol.io/specification/versioning), obojí čteno 2026-12-23.

## Doporučené pořadí

| # | Co | Přínos | Pracnost |
|---|---|---|---|
| 1 | Most se udržuje aktuální sám | velký | 1 den, jednou změna nastavení u uživatele |
| 2 | Víc příkazů jedním voláním | velký | 1 den |
| 3 | Přehled podlaží jedním dotazem | velký | 1 den |
| 4 | Přechod na novou knihovnu MCP (SDK 2) | nutná údržba | půl dne |
| 5 | Příkazy v nabídce Claude Code (`/…pripoj`) | střední | 2 hodiny |
| 6 | Co uživatel mezitím změnil ručně | střední | půl dne |
| 7 | Sada schodiště přes registr | malý v Claude Code, velký jinde | půl dne |
| 8 | Párovací kód při připojení | malý | půl dne |

## 1. Most se udržuje aktuální sám

**Dnes:** most běží ze složky `D:/Claude/BIM-light`, ve které zároveň pracuje koordinátor. Když ji nikdo
neaktualizuje, most zastará (před kontrolou o 116 změn). Od téhle kontroly to AI ohlásí a poradí, ale aktualizaci
musí někdo spustit a okno Claude Code restartovat.

**Návrh:** most dostane **vlastní složku**, ve které nikdo nepracuje (např. `D:/Claude/BIM-light-most`, druhá kopie
repozitáře). Spouštěč (`bin/bim-light-mcp.mjs`) při startu:

1. spustí most hned z toho, co má (start se nezdrží),
2. na pozadí stáhne `main`; `npm ci` pustí, jen když se změnil `package-lock.json`,
3. novou verzi připraví do vedlejší složky a přepne na ni až celou – nedokončené stažení nic nerozbije,
4. příští okno Claude Code už běží z nové verze.

**Proč ne `git pull` v dnešní složce:** měnil by soubory pod rukama session, která v ní zrovna pracuje, a sedm oken
by to dělalo najednou. **Proč ne jeden sestavený soubor z webu:** most by spouštěl kód stažený z internetu a dvě
knihovny (obrázky, 3D tělesa) mají části přeložené pro Windows, které do jednoho souboru nejdou.

**U uživatele:** jednou změnit cestu v nastavení Claude Code (jeden příkaz, připraví ho session).

## 2. Víc příkazů jedním voláním

**Dnes:** každý příkaz je jedno volání `command_run`. Místnost se čtyřmi stěnami, dveřmi a oknem = 7 a víc kol
„AI zavolá – počká – přečte odpověď“. Id nového prvku musí AI přepsat do dalšího volání.

**Návrh:** `command_run {steps: [{name, args}, …]}`. Další krok se smí odkázat na výsledek předchozího
(`"$1.created[0]"`). Všechny kroky = jedna dávka: když krok selže, vrátí se vše a odpověď řekne, který to byl a proč.
Odpověď = jeden souhrnný rozdíl a nálezy místo sedmi.

**Přínos:** úprava o deseti krocích na jedno až dvě volání, kratší čekání, míň přepisování id. Kontrola parametrů,
Zpět i `dryRun` zůstávají stejné.

## 3. Přehled podlaží jedním dotazem

**Dnes:** `project_summary` byl psaný pro schodiště – vrátí podlaží, schodiště, pohledy a počty. Co v domě je, zjistí
AI z několika dlouhých seznamů: samotné stěny ukázkového domu mají 20 000 znaků.

**Návrh:** dotaz `storey.overview {storeyId}`: místnosti (název, plocha, stěny kolem), stěny (typ, délka, od–do), okna
a dveře (stěna, rozměr, odkud), desky, schodiště, nábytek podle místností. Jeden řádek na prvek, cíl do 6 000 znaků na
podlaží ukázkového domu. Podrobnosti AI dotáhne podle id.

**Přínos:** věta „v obýváku posuň okno o půl metru doleva“ začne jedním dotazem. Dotaz pomůže i oknu AI v programu.

## 4. Přechod na novou knihovnu MCP

**Dnes:** knihovna `@modelcontextprotocol/sdk` 1.32. Řada 1 má slíbené opravy nejméně šest měsíců od 27. 7. 2026, tedy
jistě jen **asi do 27. 1. 2027**. Umí specifikaci 2025-11-25; novou 2026-07-28 umět nebude.

**Návrh:** `@modelcontextprotocol/server` 2.x. V mostu jde o pět řádků importu, `main.ts` a test přes stdio; nová
knihovna podle dokumentace obslouží i starší klienty. Pokyny serveru se v nové specifikaci posílají jinou zprávou
(`server/discover`) – ověřit, že je Claude Code čte.

**Kdy:** v lednu 2027. Před přechodem zjistit, kterou specifikaci Claude Code mluví; dokumentace to neříká.

**Bez akce:** strukturované odpovědi (`structuredContent`) nemá smysl zavádět – dokumentace Claude Code neříká, že
je AI dostane. Zdroje MCP (resources) taky ne: AI si je sama nečte tak spolehlivě jako nástroj `guide`.

## 5. Příkazy v nabídce Claude Code

Server může nabídnout hotové věty (MCP prompts); v Claude Code se ukážou po napsání `/`. Návrh: **pripoj** („připoj se
k otevřenému programu a řekni, co v něm je“), **zkontroluj** (nálezy kontroly s návrhem oprav, nic nemění), **pdf**
(výkresy do PDF do zadané složky). Uživatel si nemusí pamatovat, co má AI napsat.

## 6. Co uživatel mezitím změnil ručně

**Dnes:** když mezi dvěma větami něco posuneš myší, AI to nepozná a může pracovat se starou představou (id smazaného
prvku, stará poloha). **Návrh:** první odpověď po ruční změně dostane pole `userChanges` (kroky Zpět od posledního
volání AI a dotčené prvky). Bez nového nástroje.

## 7. Sada schodiště přes registr

Schodiště má 17 vlastních nástrojů. Jejich popisy tvoří přes polovinu celého seznamu nástrojů.

- **V Claude Code to nevadí:** od AI skryje popisy všech nástrojů a načte je, až když jsou potřeba.
- **V jiném klientu** (nebo když je to vypnuté) stojí seznam řádově 25 000 tokenů v každém rozhovoru.

**Návrh:** nechat jen `stair_context`, `stair_propose`, `stair_check` a `stair_create`, zbytek přes `command_run`.
Opravy ze `stair_check` by pak vracely volání `command_run`. **Doporučení:** nedělat, dokud se používá jen Claude Code –
dobré popisy schodiště AI pomáhají a zadarmo jsou.

## 8. Párovací kód při připojení

**Dnes:** most poslouchá jen na tomto počítači a přijme jen stránku BIM-light. Jiný **program na tvém počítači** by se
ale za stránku (nebo za most) vydávat mohl. Takový program už má přístup k tvým souborům, takže riziko navíc je malé.
**Návrh:** AI řekne čtyřmístný kód a stránka ho při připojení ukáže; uživatel jen porovná. Přidává krok při každém
připojení, proto poslední.

## Co navrhuju nedělat

- **Všech asi 900 příkazů jako samostatné nástroje.** Hledání `command_find` je levnější a po opravě najde i česká
  slova v různých tvarech.
- **Automatické otevření programu nebo připojení bez kliknutí.** Připojit smí jen uživatel (rozhodnutí z 2026-12-08).
- **Zámek souboru mezi okny.** Stačí nová kontrola při uložení: změnil-li soubor mezitím někdo jiný, most ho nepřepíše.

## Zkouška, která chybí

Jestli AI s novými pokyny pracuje líp, ukáže jen skutečný rozhovor. Zkoušky stavění přes AI jsou od 20. 12. zastavené,
proto se nedělaly. Až budou povolené: deset krátkých úkolů na ukázkovém domě (posuň, přejmenuj, najdi, vytiskni,
oprav nález) a počítat volání, chyby a tokeny před body 2 a 3 a po nich.
