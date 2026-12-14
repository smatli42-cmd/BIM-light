---
id: spotrebice
nazev: Vestavné spotřebiče
oddil: Prvky stavby
poradi: 46
nastroje: []
skupiny: []
---
**Vestavný spotřebič** je předmět volného nábytku druhu *spotřebič*: trouba, mikrovlnka, kompaktní trouba,
myčka, lednice, kávovar, zásuvka na ohřev, varná deska a digestoř. Zatím zkušebně za přepínačem
`?flags=spotrebice`.

Vyzkoušej ve scéně [Spotřebiče](ukazka:spotrebice) (s přepínačem): kuchyňská linka s troubou nad zásuvkou,
myčkou s integrovaným čelem, varnou deskou na pracovní desce a digestoří nad ní.

## Jak vložit

- **Volně**: nástroj Předmět, v seznamu šablon vyber spotřebič a klikni do půdorysu (jako židli).
- **Do přihrádky skříně**: v editoru skříně vyber přihrádku, v panelu *Spotřebič* zvol typ. Spotřebič se postaví
  doprostřed přihrádky na její desku, čelem v líci korpusu. Přihrádka ztratí police a dostane čelo *žádné*,
  u myčky a lednice čelo *integrované* (dvířka nábytku na spotřebiči, materiál dvířek).
- **Varná deska** položená na pracovní desku si sama udělá výřez (rozměr výřezu je údaj typu, menší než sklo).
  Posuň ji – výřez jde s ní; smaž ji – výřez zmizí. Digestoř nad ni dá AI příkazem *Digestoř nad varnou deskou*.

## Údaje typu

Typ spotřebiče nese **zkratku v půdorysu** (T, MV, KT, MY, LED, KV, ZO), **vestavnou niku** (šířka a výška od–do,
nejmenší hloubka), **čelo** (vlastní / integrované), **výrobce**, **kód** a **přípojky** (230 V, 400 V, voda, odpad –
zatím jen údaj). Uprav je v info boxu kusu v oddílu *Údaje spotřebiče*; platí pro všechny kusy typu.

## Kontrola niky

Když se spotřebič do přihrádky nevejde, info box i panel přihrádky ukáže hlášku, např. „Přihrádka 1: trouba
vestavná potřebuje niku š 560–568 mm, má 582 mm“. Vložení se neodmítne – uprav šířku skříně nebo přihrádky.

Spotřebič v přihrádce jde se skříní (posun, změna rozměrů). Když skříň smažeš, spotřebič zůstane volně stát
a program to oznámí. Tlačítko *Uvolnit z přihrádky* ho od skříně odpojí.

## Jak se kreslí

- Půdorys: obrys se zkratkou uprostřed, varná deska s kruhy podle počtu zón, digestoř čárkovaně (je nad
  rovinou řezu).
- Pohled a řez: čelo spotřebiče pohledem; za dvířky nábytku je spotřebič čárkovaně jako zakryté dílce.
  Integrované čelo myčky má značku sklopení (vrchol nahoře).
- 3D: zjednodušený model – tělo, černé čelo, ovládací pás a madlo.

## Výkaz Spotřebiče

Projekt › Výkazy › zdroj *Spotřebiče*: označení typu, druh, výrobce, kód, rozměry, nika, čelo, přípojky,
podlaží, místnost a skříň s přihrádkou.

## Pro AI

Dotaz `appliance.list` vypíše spotřebiče s nikou, skříní a hláškou niky; `item.templates` šablony. Příkazy
`item.place` (s `host` do přihrádky), `item.update` (`host: null` uvolní), `appliance.setType`,
`appliance.library` (obecné typy 60 cm) a `appliance.placeHood`.
