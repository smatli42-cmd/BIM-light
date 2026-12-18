---
id: spotrebice
nazev: Vestavné spotřebiče
oddil: Prvky stavby
poradi: 46
nastroje: []
skupiny: []
---
**Vestavný spotřebič** je předmět volného nábytku druhu *spotřebič*: trouba, mikrovlnka, kompaktní trouba,
myčka, lednice, kávovar, zásuvka na ohřev, varná deska a digestoř.

Vyzkoušej ve scéně [Spotřebiče](ukazka:spotrebice): kuchyňská linka s troubou nad zásuvkou,
myčkou s integrovaným čelem, varnou deskou na pracovní desce a samostatnou digestoří.

## Jak vložit

- **Volně**: nástroj Předmět, v seznamu šablon vyber spotřebič a klikni do půdorysu (jako židli).
- **Klikem do skříňky**: nástroj Předmět se spotřebičem (trouba, myčka…) a klikni do skříňky v půdorysu.
  Náhled pod kurzorem ukáže, do které přihrádky půjde: nejnižší volná, do které se vejde; když se nevejde
  nikam, nejbližší volná a hláška niky. Skříňka bez volné přihrádky – spotřebič stojí volně a program to řekne.
- **Do vybrané přihrádky**: v editoru skříně vyber přihrádku, v panelu *Spotřebič* zvol typ. Spotřebič se postaví
  doprostřed přihrádky na její desku, čelem v líci korpusu. Přihrádka ztratí police a dostane čelo *žádné*,
  u myčky a lednice čelo *integrované* (dvířka nábytku na spotřebiči, materiál dvířek).
- **Varná deska** leží na pracovní desce a sama si udělá výřez (díl výřez modelu, o 15 mm na stranu menší
  než sklo). Posuň ji nebo skříňku pod ní – výřez jde s ní; smaž ji – výřez zmizí.
- **Digestoř** je samostatný předmět (nástroj Předmět, šablona digestoř), s varnou deskou se neváže.
  Vestavná se pod horní skříňkou zavěsí na její spodní líc; komínová stojí volně, nad pracovní deskou se
  spodkem 650 mm nad ní, jinde 1 500 mm nad podlahou; výšku změníš v info boxu (*Výška nad podlahou*).

## Údaje typu

Typ spotřebiče nese **zkratku v půdorysu** (T, MV, KT, MY, LED, KV, ZO), **vestavnou niku** (šířka a výška od–do,
nejmenší hloubka), **čelo** (vlastní / integrované), **výrobce**, **kód** a **přípojky** (230 V, 400 V, voda, odpad –
zatím jen údaj). Uprav je v info boxu kusu v oddílu *Údaje spotřebiče*; platí pro všechny kusy typu.

Jiný spotřebič stejného druhu (jiný výrobce, jiná nika): v oddílu *Typ* klikni **Duplikovat typ**. Kopie dostane
další volné označení (T2…) a kus ji hned dostane – přejmenuj ji a uprav. Tlačítko je u všech předmětů volného
nábytku.

## Kontrola niky

Když se spotřebič do přihrádky nevejde, info box i panel přihrádky ukáže hlášku, např. „Přihrádka 1: trouba
vestavná potřebuje niku š 560–568 mm, má 582 mm“. Vložení se neodmítne – uprav šířku skříně nebo přihrádky.

Spotřebič v přihrádce jde se skříní (posun, změna rozměrů). Když skříň smažeš, spotřebič zůstane volně stát
a program to oznámí. Spotřebič drží svou přihrádku i po dalším dělení skříně; když přihrádka zanikne (sloučení,
nová šablona skříně), stojí volně s hláškou. Do jedné přihrádky jde jen jeden spotřebič. Tlačítko *Uvolnit
z přihrádky* ho od skříně odpojí.

## V editoru skříně

Spotřebič v přihrádce je vidět ve všech pohledech editoru – v čele, v řezu, v malém půdorysu i ve 3D – stejnou
kresbou jako v pohledu a řezu projektu (čelo, sklo, ovládací pás); za dvířky nábytku nebo integrovaným čelem
čárkovaně. Klik na spotřebič vybere jeho přihrádku a ukáže panel *Spotřebič*. Když se do přihrádky nevejde,
přihrádka je v kresbě editoru orámovaná červeně (položka grafiky *Nesedící nika spotřebiče*, ve výkresech
projektu výchozí vypnutá; barvu a pero změní styl).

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
`item.place` (s `mount: { kind: 'slot', cabinetId }` do přihrádky; bez `path` vybere přihrádku sama),
`item.update` (`mount: { kind: 'free' }` uvolní),
`itemType.duplicate` (`itemIds` přepne kusy na kopii), `appliance.setType`, `appliance.library` (obecné typy
60 cm) a `appliance.placeHood` (pomůcka: digestoř jednou nad varnou desku, bez vazby).
