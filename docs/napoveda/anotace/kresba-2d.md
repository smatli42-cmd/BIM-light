---
id: kresba-2d
nazev: 2D kresba – čáry, oblouky, šrafy
oddil: Anotace a pohledy
poradi: 20
nastroje: [draftLine, draftPolyline, draftArc, draftCircle, draftRect, draftHatch]
skupiny: []
---
**2D kresba** jsou čáry, oblouky, kružnice a šrafy, které nejsou prvky stavby – nemají výšku, materiál
ani výkaz (jako Čára a Šrafa v Archicadu nebo detailní čáry a vyplněná oblast v Revitu). Hodí se na osy,
obrysy nad řezem, terén, dlažbu terasy, doplnění detailu. Kresba v půdorysu **patří podlaží**, kresba
v okně řezu **patří jen tomu řezu**; obě mají skupinu anotací **Kresba 2D** (Vrstvy), kterou jde skrýt
nebo zamknout. Zkus [scénu 2D kresby](ukazka:kresba-2d).

## Nástroje (paleta vlevo dole)

- **Čára** (Shift+L) – dva body; po prvním kliku jde napsat délku, Tab = úhel, Enter.
- **Řetězová čára** (Shift+P) – body za sebou; po prvním kliku plovoucí nabídka **úsečka / tečný oblouk /
  oblouk bodem** (M přepíná). Klik na první bod obrys uzavře, Enter / dvojklik / pravé tlačítko dokončí,
  Backspace ubere bod. Když na tvar ještě chybí bod, Enter i dvojklik to řeknou a rozkreslené nechají. **Obdélník** (Shift+B) je metoda řetězové čáry: dvěma rohy, nebo natočený (základna
  a výška).
- **Oblouk / kružnice** (Shift+A / Shift+K) – metoda v info boxu: oblouk **třemi body** nebo **středem**
  (střed, začátek = poloměr, konec proti směru hodin); kružnice **středem a poloměrem** nebo **třemi body**.
- **Šrafa** (Shift+H) – obrys mnohoúhelníkem (i s oblouky), obdélníkem nebo natočeným obdélníkem; v info
  boxu šrafa z knihovny (nebo jen výplň), výplň pod šrafou a obrys. Ostrůvky (otvory) zadá AI nebo příkaz
  `draft.create` (pole `holes`).

Kreslí se v půdorysu i v okně řezu. Přichytává se ke koncům, středům a průsečíkům čar, ke středu a
kvadrantům oblouku, **tečně** a **kolmo** z předchozího bodu, ke stěnám a deskám (C střídá, Alt vypne).
V půdorysu fungují **pomocné čáry** jako u přesunu: vodorovně a svisle od už položených bodů (i v tečném
oblouku a oblouku bodem), kroky po 15° a rovnoběžně či kolmo k hranám stěn, desek a 2D čar.

## Kóty na 2D kresbě

Nástroj **Kóta** (D) bere body a úseky 2D čar jako hrany a rohy desky: klik na dvě rovnoběžné čáry (nebo
na čáru a líc stěny, na bod čáry) dá vzdálenost; **klik na úsek a pak do volna** dá jeho délku, u oblouku
poloměr nebo průměr (volba v info boxu). Kóta je navázaná – posun čáry ji přepočítá, změna čísla kóty
posune čáru (u délky uchopený konec, u oblouku poloměr). V **okně řezu** jde výšková kóta i kóta v řezu na
body 2D kresby řezu (konce, vrcholy). Smazáním čáry zmizí i její kóty.

## Přesná poloha, rozmístění a účaří

Vyzkoušej [scénu kreslení v půdorysu](ukazka:kresleni-pudorys).

- **Modrá čísla u vybrané kresby.** Klikni na čáru, šrafu, text, značku nebo střechu – ukáže se vzdálenost
  k nejbližším sousedům. Klikni na číslo, napiš novou hodnotu a Enter: posune se vybraný prvek, sousedé stojí.
  Čára se měří kolmo, text od vložného bodu.
  Když číslo leží přes jiný prvek, Shift+klik vybere ten prvek.
- **Rozmístit rovnoměrně** (nahoře **Pole ▾**). Vyber tři nebo víc prvků; krajní zůstanou, vnitřní se posunou
  tak, aby mezi nimi byly stejné mezery. Platí pro kresbu, příčky, okna ve stěně, svítidla i nábytek.
- **Text na účaří.** Při psaní i tažení se text chytí spodkem písmen k účaří jiného textu, i když je jinak
  velký, k vodorovné čáře nebo hraně; o kousek výš se chytí nad čárou s odsazením.

## Vlastnosti

**Pero** (tloušťku dá tabulka per podle měřítka), **typ čáry** (plná, čárkovaná, tečkovaná, čerchovaná)
a vlastní barva. Jsou to výchozí vlastnosti čáry – styl, pravidla grafiky a úpravy pohledu je mohou
přepsat (jako u ostatních prvků). U šrafy navíc šrafa, pero šrafy, výplň a obrys.

## Úpravy

Výběrem klik na čáru nebo do šrafy (Shift přidá, rámeček zleva celé, zprava i protnuté). Čtverečky táhnou
body (u kružnice střed a poloměr, u oblouku konce a střed). Přesun, kopie, otočení, zrcadlení a pole jako
u ostatních prvků; Del smaže, zamčenou kresbu nejde měnit. **Prodloužit** (Shift+E) dotáhne čáru, oblouk
nebo řetězovou čáru ke stěně, trámu nebo jiné čáře, **Oříznout** (Shift+T) odstřihne kus mezi průsečíky
(kružnice se změní v oblouk, střed čáry se vyřízne). **Stěna z čáry** (V) postaví stěnu i po úseku 2D čáry;
na čáru přijde zvolená referenční čára stěny.

## Typický postup

1. Nakresli osu stavby čerchovanou čárou (Čára, typ čáry *čerchovaná*).
2. Šrafou obdélníkem nakresli dlažbu terasy, v info boxu vyber šrafu *Dílce*.
3. V řezu nakresli řetězovou čarou terén a pod ním šrafu *Terén*.
