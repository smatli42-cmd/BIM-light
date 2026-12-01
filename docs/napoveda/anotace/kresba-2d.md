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
  Backspace ubere bod. **Obdélník** (Shift+B) je metoda řetězové čáry: dvěma rohy, nebo natočený (základna
  a výška).
- **Oblouk / kružnice** (Shift+A / Shift+K) – metoda v info boxu: oblouk **třemi body** nebo **středem**
  (střed, začátek = poloměr, konec proti směru hodin); kružnice **středem a poloměrem** nebo **třemi body**.
- **Šrafa** (Shift+H) – obrys mnohoúhelníkem (i s oblouky), obdélníkem nebo natočeným obdélníkem; v info
  boxu šrafa z knihovny (nebo jen výplň), výplň pod šrafou a obrys. Ostrůvky (otvory) zadá AI nebo příkaz
  `draft.create` (pole `holes`).

Kreslí se v půdorysu i v okně řezu. Přichytává se ke koncům, středům a průsečíkům čar, ke středu a
kvadrantům oblouku, **tečně** a **kolmo** z předchozího bodu, ke stěnám a deskám (C střídá, Alt vypne).

## Vlastnosti

**Pero** (tloušťku dá tabulka per podle měřítka), **typ čáry** (plná, čárkovaná, tečkovaná, čerchovaná)
a vlastní barva. Jsou to výchozí vlastnosti čáry – styl, pravidla grafiky a úpravy pohledu je mohou
přepsat (jako u ostatních prvků). U šrafy navíc šrafa, pero šrafy, výplň a obrys.

## Úpravy

Výběrem klik na čáru nebo do šrafy (Shift přidá, rámeček zleva celé, zprava i protnuté). Čtverečky táhnou
body (u kružnice střed a poloměr, u oblouku konce a střed). Přesun, kopie, otočení, zrcadlení a pole jako
u ostatních prvků; Del smaže, zamčenou kresbu nejde měnit. **Prodloužit** (Shift+E) dotáhne čáru, oblouk
nebo řetězovou čáru ke stěně, trámu nebo jiné čáře, **Oříznout** (Shift+T) odstřihne kus mezi průsečíky
(kružnice se změní v oblouk, střed čáry se vyřízne). **Stěna z čáry** (V) postaví stěnu i po úseku 2D čáry.

## Typický postup

1. Nakresli osu stavby čerchovanou čárou (Čára, typ čáry *čerchovaná*).
2. Šrafou obdélníkem nakresli dlažbu terasy, v info boxu vyber šrafu *Dílce*.
3. V řezu nakresli řetězovou čarou terén a pod ním šrafu *Terén*.
