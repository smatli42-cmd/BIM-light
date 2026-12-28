# Návrh: zařizovací předměty (28. 12. 2026, schváleno 28. 12. 2026)

Klikací maketa: https://claude.ai/artifact/Jcpt35U3a1rgKHmUvf9Zp2 (soukromá), totéž v repu `navrh-zarizovaci-predmety/index.html`.

![Vkládání WC: natočí se ke stěně, píše se míra na osu](navrh-zarizovaci-predmety/obr-vlozeni.png)

## 1. Podstata

1. Program už má pět předmětů se skutečným tvarem (umyvadlo, mísa na desku, WC kombi, WC závěsné, vana) a jednoduchý dřez.
2. Chybí hlavně práce s nimi: předmět se neotočí ke stěně, nejde zadat míra na osu a výkres obkladu ho nekreslí.
3. Nově: jedna ikona, klik na druh, najet ke stěně, napsat míru na osu, Enter.
4. Tvary se nemodelují myší. Vestavěné mají míry v panelu, zvláštní tvar udělá AI jako vlastní šablonu (umí už dnes).

## 2. Co program umí dnes

Zkoušeno 28. 12. 2026 na vývojovém webu (`b8fd2014b`), koupelna 3 000 × 2 000, vložení přes Nábytek › Sestavy › Předměty.

![Dnes](navrh-zarizovaci-predmety/dnes.png)

**Funguje:** tvar ve 3D i v řezu, značka ve třech podrobnostech, míry v panelu, osa odpadu, výřez v desce ve třech osazeních
s kolizí proti skříňce, výkaz, IFC `IfcSanitaryTerminal`. Příkaz umí předmět uchytit na stěnu a ten pak jde se stěnou.

**Nefunguje nebo chybí:**

| Nález | Co se stalo |
|---|---|
| Natočení | Předmět míří pořád dolů. U dolní stěny se WC vložilo do zdi a ven z domu, u levé stálo bokem. |
| Míra | Při vkládání nejde napsat číslo. Kóta jde k okraji mísy (1 016,2), ne k ose; osa se dopočítává z hlavy. |
| Vazba na stěnu | Z nabídky vznikne volný kus, po posunu stěny zůstane stát. Uchycení umí jen příkaz. |
| Kontrola | WC skrz stěnu prošlo jako „model v pořádku“. Kontrola dveří proti předmětům v kódu není (s dveřmi nezkoušeno). |
| Kóty | Nástroj Kóta předmět nezná, v půdorysu ani v řezu (zjištěno z kódu). |
| Výkres obkladu | Nekreslí žádný předmět ani vývod. |
| Předstěna | Jde nakreslit jako stěna vysoká 1 200, ale výkres stěnu roztrhá na proužky a plocha nad ní v něm chybí. |
| Nabídka | Čtyři kliknutí, než je WC v ruce. Sprcha, bidet, baterie, výlevka, pračka a žebřík nejsou. |
| Dřez | Je to krabice bez baterie. Bez pracovní desky ho program odmítne a řekne proč. |
| Výkaz | Existuje, ale v novém projektu není; musí se založit. |

Jedno WC na přesnou osu = 8 kliknutí a výpočet z hlavy, každé další 6 kliknutí.

## 3. Jak je to v praxi

| Co | Obvyklá hodnota | Zdroj |
|---|---|---|
| Umyvadlo: hrana / ventily / odpad | 850 (rozmezí 800–850) / 580, rozteč 100 / 530 | [Č] s. 7, 14, 18 |
| WC závěsné: hrana mísy / odpad / tlačítko | 400 / 220 až 230 / 1 000 | [Č] s. 14, [G] |
| Bidet závěsný: hrana / ventily / odpad | 430 / 215, rozteč 120 / 150 | [J] |
| Sprcha: baterie / hlavice / zástěna | 1 100 / 2 000–2 100 / výška 2 000, sklo 8 | [F], [R] |
| Dřez: ventily / odpad; pračka: kohout / sifon | 580 / 400–500; 400–600 / 450–600 | [Č] s. 14 |
| Osa WC i umyvadla od boční stěny | nejméně 450 | [Č] s. 17 |
| Volno před WC / umyvadlem a vanou | nejméně 500 / 650 | [Č] s. 17 |
| Předstěna: rám / opláštění | 120 až 160 / 2 × 12,5 nebo 18, k tomu obklad | [G2], [T] |

- **Výkres koupelny.** Nejlepší nalezený vzor je veřejný prováděcí projekt z 05/2026 [P]: půdorys uprostřed, čtyři pohledy
  kolem něj, kótované osy předmětů od rohu, výšky vývodů, hrany umyvadla, baterie a zástěny, předstěna čárkovaně.
  Spárořez pro veřejnou zakázku [O] naopak vývody nekótuje, takže musí jít vypnout.
- **Legenda** má označení, popis sestavy a počet [V], v interiéru i obrázek [B]. Značky jednotné nejsou (U, UM, DJ, VL, ZP1).
- **Revit:** předmět se vkládá na stěnu, Mezerník otáčí, kóta se chytá přednostně osy, dočasná kóta jde přepsat [A1], [A2].
- **Archicad:** objekt má volitelný obrys volného prostoru [A3]. **ViSoft** předmět sám přichytí a natočí ke stěně [A4].
- **Neověřeno:** texty norem ČSN 73 4108:2020, 73 4301:2026 a 01 3420 jsou placené. Odstupy jsou z výuky ČVUT, která cituje
  starší vydání, proto jen upozorní. Pravidlo, zda kótovat od obkladu, nebo od zdiva, se nenašlo.

## 4. Předměty: je, chybí, jak to má být

| Předmět | Dnes | Chybí | Jak to má být (výchozí míry) | Etapa |
|---|---|---|---|---|
| Umyvadlo závěsné | je | ventily, osa | 600 × 450, hrana 850 | Z1, Z3 |
| Umyvadlo na desku | je (mísa) | baterie | mísa 500 × 380, výřez odpadu, baterie k ní | Z2 |
| Umyvadlo zapuštěné | je (osazení mísy) | oválný tvar | totéž umyvadlo, volba Zapuštěné; míra Nad deskou | Z5 |
| Dvojumyvadlo | není | vše | 1 200 × 480, dvě mísy, dvě osy | Z5 |
| WC závěsné | je | předstěna, osa | 360 × 530, hrana 400, tlačítko 1 000 | Z1, Z4 |
| WC stojící | je (kombi) | osa | 360 × 650 × 800 | Z1 |
| Bidet | není | vše | 360 × 530, hrana 430, závěsný i stojící | Z5 |
| Vana vestavěná | je | natočení do rohu, baterie | 1 700 × 750 × 600 | Z1, Z2 |
| Vana volná, rohová | není | vše | 1 700 × 780 ovál; 1 400 × 1 400 | Z5 |
| Sprcha: žlab, vanička | není | vše | 900 × 1 200, žlab 750, spád 2 %; vanička 900 × 900 | Z2 |
| Zástěna | není | vše | 1 200 × 2 000, sklo 8; pevná, nebo s dveřmi | Z2 |
| Baterie | jen na umyvadle | samostatný kus | na stěnu, stojánková, podomítková; hlavice 2 050 | Z2 |
| Dřez | je (krabice) | tvar, odkap, baterie | 800 × 500, vlevo nebo vpravo, výřez jako dnes | Z5 |
| Výlevka | není | vše | 500 × 400, hrana 400, mřížka | Z5 |
| Pračka, sušička | není | vše | 600 × 600 × 850, volba Na sobě | Z5 |
| Žebřík | jen radiátor | vše | 450 × 1 500, od podlahy 500 | Z5 |
| Předstěna | jen nízká stěna | vše | hloubka 200, výška 1 200 nebo ke stropu | Z4 |

![Značky ve třech podrobnostech](navrh-zarizovaci-predmety/obr-znacky.png)

## 5. Nejčastější úloha: koupelna 2 × 3 m

Místnost s dveřmi 700 už stojí. Stav po všech etapách:

| Krok | Kliknutí | Píše se |
|---|---|---|
| 1. Ikona Zařizovací předměty | 1 | |
| 2. Sprcha › levý horní roh (900 × 1 200, baterie na boční stěně) | 2 | |
| 3. Pračka › pravý horní roh | 2 | |
| 4. Předstěna › horní stěna, vyplní mezeru 1 500 | 2 | |
| 5. WC › najet k předstěně | 1 | 450 Enter |
| 6. Umyvadlo › najet vedle WC | 1 | 600 Enter |
| 7. Žebřík › najet k pravé stěně | 1 | 600 Enter |
| 8. Klik do místnosti › Kóty › Výkres koupelny | 3 | |
| **Celkem** | **13** | **3 míry** |

Kontrola: horní stěna 900 + 450 + 600 + 450 + 600 = 3 000, pravá 600 + 800 + 600 = 2 000. Před WC zbývá
2 000 − 200 − 530 = 1 270, před umyvadlem 1 350. Dveře se otevřou 700 do místnosti a volného místa před WC se nedotknou.

![Hotový půdorys s kótami na osy](navrh-zarizovaci-predmety/obr-pudorys.png)

![Pohled na obklad s předměty a vývody](navrh-zarizovaci-predmety/obr-stena.png)

## 6. Jak se to chová

![Nabídka](navrh-zarizovaci-predmety/obr-nabidka.png)

- **Nabídka:** vlastní ikona v levé paletě, panel jako u nábytku. Dnešní cesta přes Nábytek › Předměty zůstane, nic nezmizí.
- **Uchycení:** předmět se natočí zády k nejbližší stěně nebo předstěně a jde s ní. Mezerník otočí ručně, Alt vloží volně.
- **Míra na osu** se měří od nejbližšího rohu, zástěny nebo osy souseda, Tab přepne stranu. Po vložení jde přepsat v kótě i v panelu.
- **Starší volné kusy** se samy nepohnou. Mají tlačítko *Uchytit ke stěně*.
- **Předstěna** je stěna s vlastním druhem. Ve výkresu tvoří jeden pohled se stěnou za ní, horní polička se obkládá a počítá.
- **Výřez v desce** zůstane, jak je. Baterie k umyvadlu na desku si udělá vlastní otvor stejným způsobem.
- **Kontrola** upozorní, nikdy nebrání: předmět ve stěně, ve dveřích nebo v jiném předmětu, osa blíž než 450, málo místa
  vpředu. Volný prostor se kreslí jen při vkládání.
- **Výpis a legenda** jsou jeden výkaz: označení, značka, popis, rozměry, výška, připojení, místnost, kusy; výrobce a kód volitelně
  ([obrázek](navrh-zarizovaci-predmety/obr-vypis.png)). Panel vybraného umyvadla je [tady](navrh-zarizovaci-predmety/obr-vybrano.png).
- **IFC:** vana, umyvadlo, WC, bidet, sprcha a dřez `IfcSanitaryTerminal`, baterie `IfcValve` FAUCET, žlab `IfcWasteTerminal`,
  pračka `IfcElectricAppliance`, žebřík `IfcSpaceHeater`, předstěna `IfcWall` PLUMBINGWALL. Vývody jako `IfcDistributionPort`.
- **AI:** „WC osou 450 od zástěny, umyvadlo 600 od něj“ = `item.place` s novým údajem `along: { wall, from, axis }`. Nový dotaz
  `item.wallSpots` vrátí volné úseky stěny a osy sousedů. Kóty, výkres i předstěna mají také příkaz a krok ve scénáři AI.

## 7. Formát dat a starší soubory

| Etapa | Změna | Převod starších souborů |
|---|---|---|
| Z1 | žádná, uchycení na stěnu formát už zná | není potřeba |
| Z2 | nové šablony sprcha, zástěna, baterie | jen číslo formátu |
| Z3 | výšky a rozteč vývodů u kusu, kóta na předmět, volba předmětů ve výkresu | doplní výchozí výšky; starý výkres zůstane bez předmětů |
| Z4 | druh stěny předstěna a její hostitel | jen číslo formátu, nízké stěny zůstanou stěnami |
| Z5 | nové šablony | jen číslo formátu |
| Z6 | výrobce, kód a popis u typu, sloupce výkazu | prázdné hodnoty, starý výkaz beze změny |

Každá změna je `SCHEMA_VERSION` + 1 s krokem převodu a zkouškou na souborech vydání 1.

## 8. Etapy

1. **Z1 Umístění ke stěně:** ikona, natočení, uchycení, míra na osu, kontrola. Platí pro všech pět dnešních předmětů a radiátor,
   takže je hned použitelná ve skutečném projektu. WC na přesnou osu: 2 kliknutí a jedna míra místo 8 kliknutí.
2. **Z2 Sprcha a baterie:** žlab, vanička, zástěna, baterie na stěnu, stojánková i podomítková.
3. **Z3 Výkres koupelny:** předměty a vývody v pohledech na obklad, kóty na osy v půdorysu i v pohledu.
4. **Z4 Předstěna:** vyplní mezeru, jeden pohled se stěnou, obklad poličky.
5. **Z5 Zbylé předměty:** bidet, dvojumyvadlo, vany, dřez se tvarem, výlevka, pračka a sušička, žebřík.
6. **Z6 Výpis, legenda a štítky**, doplnění IFC.

Každá etapa je za přepínačem, s ukázkovou scénou a nápovědou. Z2 a Z3 jdou prohodit, ostatní pořadí na sebe navazuje.

## 9. Rozhodl Code (jde změnit)

1. Kóty se měří od líce místnosti jako dnešní výkres obkladu. Tloušťku obkladu půjde zadat v nastavení a kóty ji odečtou.
2. Výšky jsou od čisté podlahy. Výchozí hodnoty z kapitoly 3 půjdou změnit u kusu i v nastavení projektu.
3. Po vložení se vrátí nabídka druhů, se Shiftem zůstane stejný předmět v ruce.
4. Vývody se kreslí jen ve výkresu koupelny, v půdorysu ne. Trasy potrubí program neřeší, patří do projektu instalací.
5. Značky U, WC, BI, VA, S, DJ, VL, PR, OT; předpony jdou změnit u typu.
6. Obrázky dlaždic si program udělá ze skutečného tvaru jako dnes, maketa na nich má jen značky.

## 10. Otázka pro uživatele

**Co po první etapě potřebuješ dřív: sprchu a baterie, nebo výkres koupelny s kótami?** Doporučuji sprchu, protože bez ní
není většina koupelen úplná ani v půdorysu.

## Zdroje

Čteno 28. 12. 2026. Míry konkrétního výrobku mají vždy přednost.

- [Č] ČVUT, výuka ZTI (tištěné strany): https://tzb.fsv.cvut.cz/files/vyuka/125tz01/zti_2023_v1.pdf
- [V] VUT, Vrána, legenda předmětů: https://www.fce.vutbr.cz/tzb/vrana.j/
- [G] Geberit, modul WC: https://www.koupelny-cz.cz/UserFiles/zbozi/dokumenty/technicky-list-111350005.pdf
- [G2] Geberit 2023, s. 36: https://cdn-geberit-country-cz.prod.web.geberit.com/_assets/local-media/instalacni-systemy-2023.pdf
- [T] TECEprofil: https://www.tece.com/sites/default/files/media-documents/main/2023-08/TG_2020%20EN%20TECEprofil.pdf
- [J] JIKA, bidet Mio: https://cdn.shopify.com/s/files/1/0463/2412/1765/files/831712.pdf
- [F] FACQ (Belgie), baterie: https://www.facq.be/en/private-customers/our-advice-for-your-projects/tap-height-where-should-you-position-your-mixer-tap-and-shower-head
- [R] Ravak, zástěna: https://www.hornbach.cz/p/walk-in-ravak-walk-in-120-cm-barva-ramu-chrom-dekor-skla-cire-sklo-gw9wg0c0sz1/12473810/
- [P] Výkres koupelny 05/2026: https://www.planskyjez.cz/assets/downloads/sparorez-koupelna-3kk.pdf
- [O] Spárořez, veřejná zakázka: https://mpsv.ezak.cz/document_1896/fd914c1e201738224e4400cbe749f6b5-d-1-4-9-b-1-08-sparorez-obkladu-pdf
- [B] Bakalářská práce FA ČVUT 2020, s. 109–119: https://www.fa.cvut.cz/galerie/diplomove-prace/2020-0-karolina-bytovy-dum-milada-85460/f5-bp-2020-pernerova-karolina-dokumentace-bp_pernerova.pdf
- [A1] Revit, vložení: https://help.autodesk.com/cloudhelp/2018/ENU/Revit-Model/files/GUID-18651C02-8190-4609-B75D-3A8A6EE6D656.htm
- [A2] Revit, osa: https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-63E81ED4-1538-486C-BD38-D06207B910F5.htm
- [A3] Archicad: https://help.graphisoft.com/AC/28/INT/_AC28_Help/140_UserInterfaceDialogBoxes/140_UserInterfaceDialogBoxes-42.htm
- [A4] ViSoft: https://www.visoft.de/solutions/visoft-premium-3d-plannings-software/?lang=en
- IFC: https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/
