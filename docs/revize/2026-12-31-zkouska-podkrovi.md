# Zkouška podkroví před vydáním 4 (31. 12. 2026)

Nezávislá zkouška na vymyšleném domě. Porovnává vydání 3 (větev `prace`, formát 196) s `main` (formát 197).

**Dům:** valbová střecha 24 600 × 14 200 mm, 23°, nadezdívka 950; pultový vikýř 13 400 mm / 3° v líci fasády, odpojený
na střechu, stěny a otvor; stropy podkroví 13 + 60 + 180 se spodním lícem +2 600 napojené na obě střechy; stará zeď 330
s otvorem 4 600 a v něm příčka 125 s dveřmi 900; čtyři příčky, šest místností s podlahami; čtyři řezy, fasáda, 3D.

## Výsledek po nálezech z 30. 12.

| Nález | Stav | Důkaz |
|---|---|---|
| Podlaha zmizí ve dveřích nové zdi v otvoru staré | **zůstávalo u tenčí zdi, opraveno teď** | oprava platila jen pro zeď v líci místnosti; u příčky 125 v otvoru zdi 330 chybělo 0,9 × 0,125 m |
| Napojený strop vyjede ven přes obvodovou zeď | opraveno | vikýřový strop končí na y 250 (vydání 3: −1 400, tedy 1,4 m před fasádou); 71,00 → 49,60 m², ručně 12,97 × 3,824 = 49,60 |
| Strop přeleze přes sousední strop | **opraveno zčásti** | se zdí připojenou ke střeše 149,17 m² (ručně 149,16); bez ní se dva stropy u valby překryjí a výkaz má 156,16 m² |
| Šikmá čárka a svislá čára mezi stropy | opraveno | řez y 4 074: jedna plocha vaty bez čar |
| Vata v přesahu vikýře | opraveno | v přesahu krokve ze dřeva, spodní vrstvy končí u stěny; přesah 6,93 m², ručně 13,7 × 0,4 + 2 × 0,15 × 4,79 (po sklonu 3°) = 6,93 |
| Klín u styku vikýře se střechou | opraveno s původním otvorem, **zůstává po zkrácení otvoru** | pruh bednění hlavní střechy se kreslí přes vatu vikýře |
| Odříznutí střechy nad boční stěnou | opraveno | podélný řez y 9 000 |
| 3D: trčící hrany stropu a otvoru | opraveno | pohled od jihovýchodu: vydání 3 má před vikýřem desku přes celou šířku, `main` nic |
| Fasáda: obrys výplně, roh nad krytinou | opraveno | jižní fasáda |
| Řez přesně v líci příčky | opraveno | řez x 9 337,5 je čistý |
| Úprava zobrazení řezu, `rule.delete` | nezkoušeno na tomto domě | kryjí testy z `79899e061` |
| Kaslík na trám jedním prvkem | hotovo za `?flags=kaslik` | viz níže |
| Stěna ke střeše po vrstvách, okap jako nastavení, vikýř jako jeden prvek s podhledem | přání, nedělá se | |

**Místnosti:** podlahová plocha i započítaná plocha od 1,30 m sedí u všech šesti. Příklad „jih západ“: 9 037,5 × 7 535 =
68,10 m²; pod hranicí 711,4 × 7 535 + 711,4 × 4 588,6 = 8,62 m². Podlaha „jih střed“ 42,24 + 4,6 × 0,1025 = 42,71 m².

## Proč rostly plochy sousedních místností o 0,07–0,10 m²

Samotná úprava stropu ani jeho otvoru to není. Obrys, napojení, odpojení, výška nad 2 m, otvor i smazání stropu (zkoušeno
v obou verzích) nezmění plochu žádné místnosti. Plochu mění jen to, co posune hranici
1,30 m. Stejně velký přírůstek umí dvě úpravy:

1. **Hrana otvoru v hlavní střeše pod vikýřem.** Nad otvorem platí výška vikýře. Rozšíření o 150 mm dá pás 150 × 711 mm =
   0,107 m²; program ukázal +0,10 a +0,11.
2. **Ubraná spodní vrstva střechy.** Sádrokarton 13 mm posune hranici o 13 / cos 23° / tg 23° = 33 mm; na 2–3 m dlouhé
   místnosti je to 0,07–0,10 m². Tady +0,18 na 5,6 m.

Obojí je správný výpočet, ne chyba. Která z nich to v tom projektu byla, ze zápisu nejde poznat; je to dohad.
Připomínka pro most: AI má po úpravě střechy vypsat, kterým místnostem se plocha změnila a proč.

## Nově nalezené

Předáno session se střechou:
1. **Cihlový klín v oknech vikýře** 300 × 127 mm po celé šířce čela. Výřez nadezdívky je vysoký 950, zeď připojená ke
   střeše sahá na 1 077. Je i ve vydání 3 a ve scéně `vikyr-siroky`.
2. **Překryv dvou napojených stropů u valby**, +7,0 m² a +1,8 m³ ve výkazu.
3. **Pruh střechy ve vatě vikýře** po zkrácení otvoru; vata vikýře navíc zůstává nad zatepleným stropem.
4. **Kaslík na zlomu:** úzký prázdný klín mezi vatou kaslíku a šikminou.
5. **Kaslík na trámu vedeném nad střechu** vyřízne střechu a krajním místnostem přidá 0,10 m².
6. **Svislá čára na rovné příčce v řezu**, od zlomu stropu a šikminy až k podlaze (řez x 12 000, y 10 126). Je i bez kaslíku;
   ve vydání 3 ve stejném řezu není, je to tedy nová chyba.

Opraveno v této zkoušce:
- podlaha ve dveřích tenčí zdi v otvoru staré zdi,
- kontrola modelu hlásila „Stěny se překrývají“ u zdi, která celá stojí v otvoru jiné zdi.

Zůstává k zařazení, není chyba střechy:
- **Objem místnosti nepočítá se stropem, který kryje jen její část nebo je složený z víc kusů.** Deska platí, až když
  jediná kryje aspoň polovinu místnosti, a pak platí pro celou. „Sever střed“: 67,37 m³, ručně 66,28 (+1,6 %). Kaslík proto
  ubere 0,19 m³ místo 0,10. Oprava mění výklad světlé výšky, patří do samostatné funkce.

## Soubor z vydání 3 v `main`

Převod 196 → 197 je beze ztráty: v datech se liší jen číslo formátu, počty všech prvků souhlasí. Uložené obrysy,
místnosti, stěny a kontrola modelu dávají tytéž odpovědi (jediný rozdíl: objem jedné místnosti o 0,001 m³).

**Změní se hned po otevření** (počítá se z téhož modelu nově):

| Výkaz | vydání 3 | `main` |
|---|---|---|
| Stropy podkroví, plocha / objem | 208,26 m² / 53,12 m³ | 149,17 m² / 37,95 m³ |
| Čelo a boky vikýře, hrubá plocha / objem | 48,62 m² / 9,08 m³ | 43,73 m² / 7,82 m³ |
| Střecha: hlavní část / přesah | 391,38 / 35,95 m² | 384,45 / 42,88 m² |

V kresbě se změní řezy vikýřem a stropem, okap vikýře, fasáda (čelo okapu má plnou výšku vrstvy) a 3D.

**Až po první úpravě:** jen obrys podlah navázaných na místnost. Stačí jakákoli úprava stěn na podlaží, i volná stěna
mimo dům. Program to ohlásí: „Deska P2 v místnosti 2.01: obrys byl z dřívější verze programu… 42,71 → 42,77 m²“.
Ručně přibude polovina dveří, 0,9 × 0,0625 = 0,056 m². Jiná opožděná změna se u zkoušených úprav
(volná stěna, posun nové zdi) v místnostech ani výkazech neobjevila.

## Myší v prohlížeči

Soubor z vydání 3 otevřený v programu přes Soubor › Otevřít, bez chyb v konzoli. Funguje: výběr stropu přes Tab, zrušení
a obnovení napojení na střechu tlačítkem, příčka dvěma kliky (rozdělí místnost), dveře do ní klikem, tažení rohu stropu
a Zpět. Řezy, fasáda a 3D se zkoušely jen příkazy a obrázky z jádra, ne myší.

Poznatek: roh dlouhého stropu nejde bez Altu posunout o málo. Směr se přitáhne k vodorovné do 4° (standard ručního
kreslení), u hrany 13,4 m je to až 940 mm; tah o 500 mm se vrátil na původní místo. Je to podle pravidla, ne chyba;
návrh: přitahovat jen, když je kurzor od přímky blíž než pár bodů obrazovky.

## Kaslík na trám (`?flags=kaslik`)

Trám 120/160, horní polovina ve stropu. Ručně: šířka 120 + 2 × 10 + 2 × 13 = 166, dno 2 520 − 10 − 13 = 2 497.

| Případ | Ručně | Program |
|---|---|---|
| pod rovným podhledem | 166 / 2 497 | 166 / 2 497, čela po obou stranách |
| na zlomu | 166 / 2 497 | 166 / 2 497, jedna strana čelo, druhá šikmina |
| odsazení 40 / 15 / dole 25 | 201 / 2 482 | 201 / 2 482 |
| úbytek plochy stropu, 5 575 × 166 | 0,93 m² | 0,92 m² |
| posun trámu o 150 k okapu | kaslík jde s ním | ano |
| smazání | vše jako předtím | čísla shodná |
| nahrazení výřezů a desek kaslíkem | jako čistý kaslík | řez shodný bajt po bajtu |

V prohlížeči na `main`: výběr trámu, tlačítko *Obložit kaslíkem*, pod rovným stropem i na zlomu 166 / 2 497; odsazení 40 v panelu
dá šířku 226 (ručně 120 + 80 + 26); Zpět vrátí jeden krok. Ostatní řádky tabulky jsou zkoušené příkazy.

Otvor přímo ve střeše příkazem založit nejde, zkoušelo se tedy obejití z desek a otvorů ve stropu.
