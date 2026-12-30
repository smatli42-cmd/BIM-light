# Úklid a první kroky nového uživatele (30. 12. 2026)

## Úklid (beze změny chování)

- **Přepínače:** `podhledy-zarizeni` a `rozhrani-sekce` odstraněny i se starým pravým panelem. Seznam přepínačů je prázdný.
- **Mrtvý kód:** přes 60 nevolaných funkcí a typů a vzhled prvků, které v programu nejsou.
- **Zdvojené výpočty:** uložení a výběr textového souboru, velikost plátna, bod v mnohoúhelníku a vzdálenost
  od úsečky mají jedno místo.
- **Pomalé testy mostu k AI:** každý obrázek načítal všechna písma Windows. Teď jen čtyři, která kresba používá
  (471 → 43 ms; 159 kreseb shodných na bajt).
- **Pomalý test křesla ušák:** jeden test počítal 26 tvarů za sebou (asi 10 s). Je rozdělený po mírách, žádná
  zkouška neubyla. Limity času se nezvedaly.
- **Velikost souborů:** nic nepřekračuje 400 řádků, výjimky i karanténa testů jsou prázdné. Nejblíž limitu jsou
  `commands/cabinet/table.ts` (379), `select-tool.ts` (375) a `draft-engine.ts` (373).

Nechal jsem být: drobná zdvojení pomocných výpočtů s vektory a prvků formuláře v info boxu, dělení souborů
u hranice (pracují v nich jiné sessions) a zkrácení dvanácti dokumentů nad 40 KB (dělí jen uživatel).

## První kroky nového uživatele

Prázdné úložiště, web, úloha: místnost 4 × 3 m s oknem a dveřmi, kóty, PDF. Na 1366 × 768 prošla celá až do
staženého PDF. Na 1920 × 1080 a 2560 × 1440 jsem prošel jen začátek a typické chyby začátečníka, ne celou úlohu.

**Šlo hladce:** kreslení stěn s psaním délky, uzavření obrysu, okno, dveře, přesná poloha okna přepsáním modré
míry, místnost, kóta, Organizátor (tlačítko samo říká „Umístit 1 pohled na 01“), export.

**Kde jsem nevěděl, co dál:**

| Místo | Co se stalo | Stav |
|---|---|---|
| Prázdný výkres | dole „Klikni na stěnu…“, i když žádná není | opraveno: řekne, čím začít |
| Nápověda | chyběl návod na první místnost, „nakreslit stěnu“ nenašlo nic | nová stránka [První kroky](../napoveda/zaciname/prvni-kroky.md) |
| Export PDF v nápovědě | nepsalo se, že nejdřív je třeba výkres | doplněno |
| Kóta celé stěny | řetěz položený blízko stěny měl celkovou délku přes čísla | opraveno: odstup je aspoň výška textu |
| Export PDF bez výkresu | okno jen napíše, kam jít | návrh 1 |
| Klik oknem mimo stěnu | nic se nestane a nic to nenapíše | návrh 2 |
| Délka `4` nebo `3,5` | vznikne stěna 4 mm nebo 3,5 mm, skoro neviditelná | návrh 3 |
| Nabídka Kóta | „Celou stěnu“ v ní není, je jen v nastavení vlevo, které nabídka překryje | návrh 4 |

## Návrhy (změny ovládání, neudělané)

1. V okně exportu bez výkresu tlačítko **Založit výkres s tímto půdorysem**: list, půdorys a zpět do exportu.
2. Klik oknem, dveřmi nebo otvorem mimo stěnu ukáže hlášku „Klikni na stěnu“, jako to dělají trámy.
3. Délka stěny pod 50 mm: hláška „Míry jsou v milimetrech, myslel jsi 4 000?“ s tlačítkem na opravu.
4. **Celou stěnu** přidat do nabídky Kóta.
5. Hledání v nápovědě po slovech a bez koncovek (dnes „kreslit stěnu“ nenajde „kreslení stěn“).
6. Kratší texty stavového řádku, na 1366 se nevejdou. Místo „info box“ psát „nastavení vlevo“.

Doporučuji začít 1 a 3: první zastaví každého, kdo chce tisknout, druhý udělá chybu, kterou není vidět.
