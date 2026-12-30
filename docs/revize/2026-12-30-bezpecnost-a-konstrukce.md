# Bezpečnost programu a testy konstrukcí (2026-12-30)

Zadání: cizí soubor nesmí v programu nic spustit ani poslat data ven, klíč k AI nesmí opustit prohlížeč uživatele
a repo nesmí obsahovat klíče ani osobní data. Druhá část: testy, které nic nehlídají, u základů, trámů, krovu,
prostupů, atiky a izolací.

## K rozhodnutí

1. **Vydat vydání 3 do pracovní verze.** Kromě novinek nese i bezpečnější otevírání souborů popsané níže.
   Doporučení: vydat co nejdřív. Do té doby v pracovní verzi otevírat jen vlastní soubory.
2. **Vlastní adresa webu.** Klíč k AI leží v prohlížeči pod adresou `smatli42-cmd.github.io` a tu sdílí všechny
   weby téhož účtu na GitHubu. Každý z nich by klíč uměl přečíst. Dnes to nevadí, dokud jsou všechny jen vaše.
   Doporučení: až program dostanou další lidé, dát ho na vlastní doménu.

Ostatní je opravené nebo v pořádku a nic nečeká.

## Bezpečnost

**Co se zpřísnilo.** Texty a barvy ze souboru teď projdou při zobrazení třemi kontrolami:

- ošetří se tam, kde obrázek vzniká, takže název s uvozovkou nebo závorkou se dál ukáže správně;
- obrázky v nabídkách a editorech jdou do stránky jediným místem, které pustí jen kreslicí značky (dřív 17 souborů);
- sestavená stránka povolí jen vlastní skripty a adresy služeb, které program opravdu volá.

Obrázek půdorysu z jádra navíc nenačte obrázek z webu ani z disku, jen uložený v projektu. Hlídají to testy: zkušební
projekt se v prohlížeči otevře a projde editorem typů; každý prohlížečový test teď
spadne, když stránka něco zakáže; nové místo mimo kontrolu a chybějící adresu služby odmítne test v `tools/`.

**Co se prověřilo a je v pořádku.**

| Oblast | Výsledek |
| --- | --- |
| Vstupy | Soubor projektu, šablona, knihovna, schránka, .bimmod, záloha i most končí v témže modelu, platí pro ně táž oprava. Import SVG a DXF má vlastní čtečku, skripty a odkazy nepřevezme. |
| Výstupy | CSV má pojistku proti vzorcům, IFC a PDF texty kódují, PDF nemá odkazy ani skripty. |
| Kam program volá | Claude (jen s klíčem uživatele), ČÚZK, technická mapa krajů, památky, voda, příroda a geologie (jen výřez mapy nebo hledaný text), most na tomto počítači, vlastní `verze.txt`. |
| Klíč k AI | Jen v prohlížeči uživatele, čte ho jediné místo. Není v projektu, šabloně, vývozu nastavení ani v záložním stažení. |
| Most k AI | Poslouchá jen na tomto počítači a přijme jen stránku programu. |
| Repo a historie | Klíče, hesla, telefony ani e-maily v souborech nejsou. Autor commitů má v historii svůj e-mail z nastavení gitu, to je u Gitu běžné. V `docs/vyzkum-postup-ai.md` je jedna cesta na disku s uživatelským jménem Windows; neškodí, text rozhodnutí měníte vy. |
| Knihovny | V programu 0 známých zranitelností. Šest hlášení je v nástroji, kterým se web sestavuje; na web se nedostanou a opravná verze zatím není (jen návrat ke starší). |

Prohlížečem se zkoušel soubor projektu, ostatní vstupy se prošly čtením kódu.

## Testy konstrukcí

Do výpočtu se vloží jedna schválná chyba a zjistí se, jestli některý test spadne.

| Oblast | Vložených chyb | Testy je hned poznaly | Neprošlo sítem |
| --- | --- | --- | --- |
| základy (pasy, patky) a jejich příkazy | 80 | 57 | 23 |
| trámy, sloupky a jejich příkazy | 53 | 35 | 18 |
| krov a jeho příkazy | 50 | 36 | 14 |
| prostupy deskou a střechou | 22 | 19 | 3 |
| atika, oplechování, žlaby | 28 | 19 | 9 |
| ploché střechy a zateplené ostění | 22 | 13 | 9 |
| překlady nad okny a dveřmi | 12 | 12 | 0 |
| **celkem** | **267** | **191 (72 %)** | **76** |

Skutečná chyba programu se tu nenašla, chyběly jen kontroly. Přibylo 36 testů, hlavně tam, kde by chyba změnila míru
nebo výkaz: výšky částí pasu při různé hloubce, osamostatněná patka, strana kleštiny po zrcadlení, výměna mezi krokvemi,
které nejsou rovnoběžné, kleština přesně na krokvi ve čtyřech sklonech, výměny u střešního okna, výška atiky nad
povrchem, objem plechu a průřez žlabu, délka překladu i s uložením.

**Ručně upravený krov** se zkoušel zvlášť ve čtyřech sklonech a třech natočeních domu. Každý druh trámu se posunul,
krov se přepočítal, trám se vrátil a smazal. Posunutý trám držel místo, nic se nezdvojilo, vrácený seděl na desetinu
a smazaný se nevrátil. Jeden sklon a natočení zůstávají jako stálý test.

**Co se nedělalo.** Komín program jako samostatný prvek nemá, je to prostup střechou. Z nezachycených chyb zůstávají bez testu ty, které výsledek nezmění nebo posunou jen popisek (rozmístění
výškových rámečků, značky vpustí, umístění kót na výkresu vazby), a část výpočtů zatepleného ostění.
