---
id: editor-sablon
nazev: Editor vlastních šablon
oddil: Prvky stavby
poradi: 46
---
Editor postaví nebo upraví **vlastní šablonu** nábytku bez AI – jako editor rodin v Revitu nebo objektů
v Archicadu. Šablona jsou **míry** (šířka, výška, noha…) a **díly**, jejichž poloha a rozměry se z měr počítají.
Vyzkoušej ho ve scéně [Editor vlastních šablon](ukazka:editor-sablon).

## Jak otevřít

- **Upravit šablonu** u vybraného kusu z vlastní šablony, v řádku **Typ a šablona**.
- **Nová šablona** u nástroje **Předmět**, v řádku **Typ, natočení a šablona**; začíná se třemi mírami a bez dílů.
- **Knihovna › Nábytek › Vlastní šablony**: ⋯ na dlaždici nabídne Upravit šablonu, vlevo je + Nová šablona;
  klik na dlaždici vloží kus do výkresu.

Editor má vlastní záložku. Vlevo je paleta a panel se sekcemi **Míry, Díly, Materiály, Vztahy a kontroly,
Předmět**, uprostřed velký pohled a vpravo tři malé (půdorys, zepředu, zboku, 3D; klik na malý ho vymění za velký).

## Míry

- Číslo u míry je **zkoušená hodnota**: mění jen kresbu, šablona zůstane. Totéž udělá **klik na kótu** v kresbě.
  **Vrátit výchozí** v záhlaví ji zruší.
- Klik na název míry ji rozbalí: název, jméno ve vzorcích, výchozí hodnota, krok, meze a jednotka. Přejmenovaná
  míra se přepíše i ve vzorcích. Použitou míru odebrat nejde, řádek řekne, kde se používá.

## Díly

Měkký prošívaný díl popisuje stránka [Čalounění desky](napoveda:calouneni).

Díl přidáš v paletě nebo tlačítkem **Přidat díl**; vybereš ho v kresbě nebo v seznamu. Do pole polohy
a rozměru patří číslo, míra nebo vzorec (`výška - deska`); pod polem je výsledek v mm.

- **Šipka v poli** nabídne pevné číslo, míru, vzorec nebo z čísla udělá novou míru.
- **Umístit** napíše vzorec za tebe: na začátek, na střed, na konec, přes celou šířku, za jiný díl nebo až
  k němu (noha pod desku).
- **Opakování a zrcadlení** – jedna noha, dva kusy dozadu a zrcadlo do šířky dají čtyři nohy se společnými
  vzorci.
- **Kdy se kreslí** – vždy, nebo jen když platí podmínka (police jen se zaškrtnutou mírou).

Chybný vzorec zůstane červeně v poli s návrhem opravy; kresba drží poslední platný vzorec.

## Obrys dílu

Díl s tvarem **Vytažený obrys** má tlačítko **Kreslit obrys…**. Otevře
[Editor 2D](napoveda:editor-2d) s čárkovaným rámem dílu, na který se kreslení přichytí, a ostatními díly šedě.
V panelu vlevo zvolíš *Vytáhnout* (směr) a *Při změně*: **Natáhnout s dílem**, nebo **Držet přesný tvar**. **Hotovo** vrátí obrys
do šablony jedním krokem Zpět. Obrys musí být jeden a uzavřený; otvor udělej dílem Výřez.

## Osazení do desky

Předmět, který se dá uložit **na plochu**, má v sekci **Předmět** volby **Osazení do desky**: na desku, zapuštěné, pod
desku. Zaškrtni, které dovolí, a vyber výchozí. U zapuštěného je vzorec, kolik mm okraje zůstane nad deskou (`20`
nebo `výška / 5`). Otvor v desce se spočítá z tvaru dílů, u „pod desku“ z prohlubně mísy. Předmět s výřezem v desce
bez osazení program při výpočtu ohlásí.

Všechny pohledy pak ukazují i kus desky. Volba **Deska** v záhlaví přepne, které osazení ukázat, nebo desku vypne
(**Bez desky** = celý tvar); do šablony se nic z toho neukládá. Víc v kapitole [Předměty](napoveda:predmety).

## Zkouška rozsahů

Přepočítá šablonu pro nejmenší, výchozí a největší hodnotu každé míry. Klik na políčko ukáže kus v té velikosti;
u nálezu je oprava meze nebo úprava kontroly. **Kontrola** je vzorec, který musí platit, a věta,
kterou uvidíš u kusu, když neplatí.

Každá změna je jeden krok Zpět a kusy v půdorysu se přepočítají samy.

## Pro AI

Stejné úpravy jdou příkazy `itemTemplate.new`, `itemTemplate.setParam`, `itemTemplate.setFormula`,
`itemTemplate.addPart`, `itemTemplate.setPart`, `itemTemplate.placePart`, `itemTemplate.setCheck`,
`itemTemplate.editOutline` a `itemTemplate.applyOutline`; zkoušku rozsahů vrátí dotaz `itemTemplate.flexMatrix`,
možnosti umístění `itemTemplate.placements`. Okno editoru otevře `app_editor` › `open: itemTemplate` s `templateId`.
