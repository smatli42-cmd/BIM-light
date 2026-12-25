# Levý panel nábytku – schválená maketa

Stav: **schváleno 26. 12. 2026.** Staví se po etapách (oddíl 5) za přepínačem `?flags=nabytek-menu`.

- Klikací maketa: https://claude.ai/artifact/7FUZSXscvHUP3mV2zeiho8 (soukromá). Totéž v repu:
  `docs/navrh-menu-nabytku/index.html`, skládá se příkazem `node docs/navrh-menu-nabytku/sestav.mjs`.
- Zdroje: `kresby.js` obrázky funkcí, `data.js` co je ve které skupině, `plocha.js` kresba a náhled pod kurzorem,
  `panel.js` panel, `ovladani.js` klikání, `style.css` tokeny z `docs/prirucka-vzhledu.md`.
- Přímý odkaz na stav: `#pricka`, `#stul-podnoz`, `#prehled-calouneni`, `#spolecny`, `#pricdil`, široká podoba `#pricka-siroky`.

## 1. Jak panel funguje

1. **Dvě záložky: Přidat a Nastavit.** Přidat = 12 obrázkových skupin (stůl 6, sestava 9). Skupina se otevře místo
   přehledu, šipkou zpět. Nastavit = rozměry, materiály, označení, kóty, výpisy, zámky.
2. **Vybraná věc nabídku zúží.** Přihrádka, příčka, police a bok otevřou Přidat (co k nim jde). Tyč, čalounění,
   čelo, podnož a díl z AI otevřou Nastavit. Druhá záložka je vždy o jedno kliknutí vedle.
3. **Klik na obrázek → místo v kresbě.** Pod kurzorem je náhled s mírami; po kliknutí je nová věc vybraná.
4. **Hledání** najde funkci i podle běžného slova („polštář“ → čalounění).
5. **Nový kus nábytku** je jedno místo pro skříň, stůl, lavici, pult, polici i sestavu. Otevře ho Nábytek v paletě.
6. **Díly z AI** jdou na kteroukoli desku (dvířka, bok, příčka, strop, dno, deska stolu, opěrák) z obou stran. Deska
   se ukáže čelem: vybrat tvar → ukázat místo → náhled se přichytí na osu, hranu a roh → míry, otočení, zrcadlení,
   počet, souměrně podle osy. „Nechat AI vymodelovat…“ je ve stejné skupině: k čemu díl bude, popis, míry,
   skica → návrh → uložit a umístit. Ruční 3D modelování v návrhu není.
7. **Úzká paleta ikon** zůstává jen jako rychlá zkratka; každá její funkce má místo v panelu.
8. **Široká podoba** má skupiny vlevo jako seznam a stránku vpravo, obrázky po čtyřech.

## 2. Soupis funkcí

Kde dnes: **P** panel, **V** vlastnosti po vybrání dílce, **I** úzká paleta ikon, **D** nabídka Další, **O** jiné okno,
**AI** jen příkaz pro AI, **–** neumí ani jádro. „E“ = etapa z oddílu 5.

### Vznik kusu

| Funkce | Dnes | V novém panelu | E |
| --- | --- | --- | --- |
| Skříň na míru, prázdný korpus | O nástroj | Nový kus › Skříně | 3 |
| Šablony skříní (šatní, dvířka, komoda, podkrovní, regál, kuchyňské, pod dřez) | O knihovna, P Šablona | Nový kus › Skříně; Přidat › Šablony a atypy | 3 |
| Stoly: pracovní, jídelní, kulatý, konferenční | O knihovna | Nový kus › Stoly | 3 |
| Lavice | – (jen složit, asi 8 kliků) | Nový kus › Sezení, pulty | 3 |
| Židle a křesla | O Předmět (v knihovně je kategorie prázdná) | Nový kus › Sezení, pulty | 3 |
| Ostatní předměty | O Předmět | Nový kus › Sestavy › Předměty | 3 |
| Pult se zvýšenou deskou (`cabinet.addLedge`) | AI | Nový kus › Sezení, pulty | 3 |
| Volná deska na podpěrách (`cabinet.createTop`) | AI | Nový kus › Sezení, pulty | 3 |
| Police na konzolích, plovoucí, šatní deska | O knihovna | Nový kus › Sezení, pulty | 3 |
| Sestava, šatní stěna | O výběr více kusů | Nový kus › Sestavy | 6 |
| Moje atypy: vložit | O knihovna | Nový kus › Sestavy; Šablony a atypy | 3 |
| Moje atypy: uložit | D | Šablony a atypy; Nastavit › Uložit do knihovny | 3 |
| Správa knihovny, složky, přenos mezi projekty | O knihovna | zůstává v okně Knihovna – je to správa souborů, ne úprava kusu; vede tam „Spravovat díly…“ | – |

### Vnitřek

| Funkce | Dnes | V novém panelu | E |
| --- | --- | --- | --- |
| Příčka, pevná police | P, I | Vnitřek; výběr přihrádky | 1 |
| Příčka pod polici (jen část výšky) | I Na plochu | Vnitřek; výběr police | 1 |
| Víc stejných příček nebo polic naráz | P počet | Vnitřek › Víc naráz | 1 |
| Srovnat na stejné | I | Vnitřek; Nastavit přihrádku | 1 |
| Sloučit přihrádky | P, I | Vnitřek; Nastavit přihrádku | 1 |
| Světlá míra přihrádky | P Upřesnit | Nastavit přihrádku | 1 |
| Nastavitelná police | P, I | Vnitřek; výběr přihrádky | 1 |
| Výsuvná police (`pullOuts`) | AI | Vnitřek; výběr přihrádky | 1 |
| Police v části šířky | I Na plochu | Vnitřek; výběr přihrádky a příčky | 1 |
| Rozpětí polic, tabulka pro hlídání průhybu (`setShelfSpans`) | AI | Nastavit › Materiály › Rozpětí polic | 5 |
| **Deska k příčce vlevo, vpravo, na obě strany** | I Na plochu | výběr příčky (první tři obrázky) | 1 |
| Deska k libovolné ploše | I Na plochu | Desky a tvary › Deska k ploše | 1 |
| Šatní tyč pevná, výsuvná | P, I | Vnitřek; výběr přihrádky | 1 |
| Dvě tyče nad sebou | P (přidat dvakrát) | Vnitřek; výběr tyče | 1 |
| Tyč: profil se skutečným řezem, vlastní profil | V výběr textem | Nastavit tyč › Profil | 5 |
| Tyč: výška, druh, délka výsuvu | V, P | Nastavit tyč | 5 |
| Zdvojená příčka | I | výběr příčky; Desky a tvary | 1 |
| Mezera zdvojení | V | Nastavit zdvojenou desku | 1 |

### Čela, vzhled, úchytky

| Funkce | Dnes | V novém panelu | E |
| --- | --- | --- | --- |
| Pant vlevo, vpravo, pár, otevřená, výplň | P, I | Čela | 5 |
| Zásuvky stejné a jejich počet | P, I | Čela; Nastavit čelo | 5 |
| Zásuvky různých výšek (`drawerHeights`) | AI | Čela › Zásuvky různé | 5 |
| Výklop nahoru, sklopná dvířka | – | Čela | 7 |
| Rozdělit jen dvířka | I | Čela; výběr čela | 5 |
| Čelo nezávislé na přihrádkách, sloučit čela | P Podrobnosti, V | Čela | 5 |
| Posuvné dveře: křídla, montáž, koleje, výplň | P | Čela › Posuvné dveře (vlastní stránka) | 5 |
| Usazení naložené, polonaložené, vložené | P | Vzhled čel | 5 |
| Styl čela, míry stylu, sklo, lamely | P | Vzhled čel | 5 |
| Vlastní styl: nový, smazat | AI | Vzhled čel | 5 |
| Styl a úchytka jen jednoho čela | V | Nastavit čelo | 5 |
| Úchytka: druh, vlastní z AI | P | Úchytky | 5 |
| Úchytka: kde na čele | P text | Úchytky › Kde na čele | 5 |
| Rozteč madla | I opakovaný klik | Úchytky › Míry | 5 |

### Desky a tvary

| Funkce | Dnes | V novém panelu | E |
| --- | --- | --- | --- |
| Libovolný dílec ve skříni | V, jen při zavřeném editoru | Desky a tvary › Volná deska; role a natočení v Nastavit | 1 |
| Rozdělit desku | I Na plochu | Desky a tvary; výběr desky | 1 |
| Otvor, výřez, výřez pro sifon | I Na plochu, V | Desky a tvary; výběr desky | 2 |
| Výřez podle tvaru předmětu | V | Desky a tvary | 2 |
| Vlastní obrys v Editoru 2D | V | Desky a tvary; výběr desky | 2 |
| Profil hrany po stranách | V | Desky a tvary; výběr desky | 2 |
| Ohýbaná deska, ohyb jen části hrany (`fromAt/toAt`) | P Podrobnosti; AI | Desky a tvary | 5 |
| Latě a lamely | P Podrobnosti | Desky a tvary | 5 |
| Trojúhelníková podpěra (`addBoard triangle`) | AI | Desky a tvary | 2 |
| Profil po dráze | P Podrobnosti | Desky a tvary | 5 |
| Profil kolem korpusu | P Podrobnosti | Lišty a šikmina; Sokl a nohy | 5 |
| Rozměry, poloha, název, role, natočení, dekor, hrana | V | Nastavit desku | 2 |
| Zámek ruční úpravy | I | Nastavit desku; Nastavit › Zámky | 2 |
| Smazat, obnovit smazané | I, D | koš v hlavě panelu; Nastavit › Zámky | 2 |

### Čalounění a doplňky

| Funkce | Dnes | V novém panelu | E |
| --- | --- | --- | --- |
| Šest vzorů, vlastní vzor z AI | V po vybrání desky | Čalounění; výběr desky | 2 |
| Pěna, pole, rozteč, odsazení, potah, strana desky | V | Nastavit čalounění | 2 |
| Konzole L, ohýbaná, vlastní z AI, skryté trny | V text | Doplňky; výběr police | 2 |
| Háčky, věšáková lišta, zrcadlo, polička na čelo | V text | Doplňky; výběr čela | 2 |
| Totéž na bok a příčku | – | Doplňky; výběr boku a příčky | 2 |
| Kolečka a nožky pod dno (`addFitting caster / foot`) | AI | Sokl a nohy | 2 |
| LED pásek | – | Doplňky; výběr police | 7 |
| Elektrická zásuvka v boku | O Předmět v půdorysu | Doplňky | 4 |
| Vlastní nebo knihovní předmět přímo v editoru skříně a stolu | – (jen v půdorysu) | Doplňky › Předmět; stůl › Doplňky desky | 4 |
| Průchodka, blok zásuvek, zásuvka pod desku, žlab | V u stolu | Doplňky; stůl › Doplňky desky | 3 |

### Sokl, lišty, šikmina, nastavení

| Funkce | Dnes | V novém panelu | E |
| --- | --- | --- | --- |
| Bez soklu, ustoupený, lícující, nožky s lištou, viditelné nožky | P | Sokl a nohy | 5 |
| Nožky: počet, řada, od čela, zad a boku, zadní, zapuštění | P text | Sokl a nohy › Nožky | 5 |
| Klipy krycí lišty | AI | Sokl a nohy › Nožky | 5 |
| Nohy a podnož z AI pro skříň, lavici a sestavu | – (jen stůl) | Sokl a nohy | 7 |
| Lišty vlevo, vpravo, nahoře, dotáhnout | P, I | Lišty a šikmina | 5 |
| Šikmina podle střechy, ruční, zaklopení | P Podrobnosti | Lišty a šikmina | 5 |
| Šířka, výška, hloubka | P | Nastavit (nahoře) | 1 |
| Materiály, tloušťky, hrany, obarvit klikáním | P, V | Nastavit › Materiály | 5 |
| Označení, název, natočení, výška nad podlahou | P | Nastavit › Označení a poloha | 5 |
| Kóta, zamknout míru, obnovit kóty | I | Nastavit › Kóty a výkres | 5 |
| Kóty po dílcích v pohledu (`setViewChains`) | AI | Nastavit › Kóty a výkres | 5 |
| Výkres samotné skříně | AI (v panelu jen sestava) | Nastavit › Kóty a výkres | 5 |
| Legenda dílců, otevřít ve 3D | D | Nastavit › Kóty a výkres | 5 |
| Seznam dílců, kování, spotřebiče | D, P | Nastavit › Výpisy | 5 |
| Změnit slovy (AI) | P hlava | Nastavit | 1 |
| Zoom, okna pohledů, přichytávání, zobrazení | spodní lišta | zůstává – platí pro celou plochu, ne pro nábytek | – |

### Stůl

| Funkce | Dnes | V novém panelu | E |
| --- | --- | --- | --- |
| Deska obdélník, kruh | V text | Deska stolu | 3 |
| Deska se zaoblenými rohy, vlastní obrys | V Tvar dílce | Deska stolu | 3 |
| Rozměry a hrana | V | Deska stolu; Nastavit | 3 |
| Tloušťka desky | AI | Deska stolu | 3 |
| Materiály, označení a poloha stolu | – v panelu chybí | Nastavit | 3 |
| Podnož: rám, čtyři nohy, centrální, X, lichoběžník, z AI | V | Podnož; Díly z AI | 3 |
| Profil (3 druhy) a počet podnoží | V text | Podnož | 3 |
| Jiný profil podnože | AI | Podnož › Jiný… | 3 |
| Odsazení podnože od konců a od boků | AI jednou hodnotou | Podnož › Rozměry | 3, 7 |

### Díly z AI

| Funkce | Dnes | V novém panelu | E |
| --- | --- | --- | --- |
| Knihovna vlastních tvarů s obrázky | O Vlastní šablony | Díly z AI | 4 |
| Ruční umístění dílu na libovolnou desku a stranu | AI (`item.place`), jen vnější strana | Díly z AI: plocha, náhled, přichycení | 4 |
| Míry, poloha od hran, otočení, zrcadlení | O předmět v půdorysu | Nastavit díl | 4 |
| Počet s roztečí, souměrně podle osy | – | Nastavit díl | 4 |
| Vymodelovat slovy a skicou | AI přes most, O editor šablon | Díly z AI › Nechat AI vymodelovat… | 4 |
| Úprava tvaru po částech | O editor šablon | zůstává v editoru šablon; z panelu „Upravit slovy“ a „Spravovat díly…“ | – |

### Sestava, pracovní deska, vestavby

| Funkce | Dnes | V novém panelu | E |
| --- | --- | --- | --- |
| Přidat kus, skříň z půdorysu, připojit sestavu | O panel sestavy | Kusy | 6 |
| Seznam kusů, pořadí, vyjmout, upravit vnitřek | O | Kusy; Nastavit skříňku | 6 |
| Krycí deska, sokl, bok, záda, lišta, sedák, opěrák, vlastní deska | O text | Společné díly | 6 |
| Společný díl: od kusu do kusu, přesah, tloušťka, konce soklu | O | Nastavit společný díl (stejná pole jako dnes) | 6 |
| Pracovní deska, přesahy, výřezy | O | Pracovní deska | 6 |
| Rohy pracovní desky | O text | Pracovní deska › Rohy desky | 6 |
| Pracovní deska na jediné skříňce | O, nutná sestava | Vestavby | 6 |
| Materiál společného dílu | AI | Nastavit společný díl | 6 |
| Spoj na pokos, na tupo, v řadě | O | Pracovní deska | 6 |
| Trouba, mikrovlnka, kompaktní, ohřev, kávovar, myčka, lednice | P výběr textem | Vestavby; výběr přihrádky | 6 |
| Čelo na spotřebič | P | Vestavby | 6 |
| Varná deska, dřez, umyvadlo | O | Vestavby | 6 |
| Digestoř (`appliance.placeHood`) | AI | Vestavby | 6 |
| Název, výkres atypu, výpisy, uložit, rozpustit | O | Nastavit | 6 |

Žádný řádek nezůstal bez místa. Mimo panel zůstávají záměrně tři věci: správa souborů v Knihovně, spodní lišta plochy
a úprava tvaru po částech v editoru šablon.

### Kolik kliknutí

| Úkon | Dnes | Nově |
| --- | --- | --- |
| Nový stůl | 3–4, vloží se do počátku podlaží | 4: Nábytek, Stoly, druh, místo |
| Lavice s polstrováním | asi 8, bez šablony | 4: Nábytek, Sezení, Lavice, místo |
| Police k jedné příčce | 3–4, začíná jen v ikonách | 3: příčka, Deska vlevo, výška |
| Čalounění desky | 4 přes textovou nabídku | 3: deska, Čalounění, vzor |
| Podnož od AI na stůl | 1 z vlastností stolu | 2: Podnož, obrázek |
| Ozdobný díl od AI na příčku | nejde | 4: příčka, Díly z AI, díl, místo |

### Co návrh napravuje navíc

- Stůl ukazuje celou paletu skříně a její příkazy končí chybou „je stůl – nemá korpus“. Nově má stůl vlastní
  skupiny i zkratky, kde nic takového není (E3).
- Stůl se vkládá do počátku podlaží. Nově na místo kliknutí (E3).
- Židle jsou v jiném nástroji než ostatní nábytek. Nově na stejném místě (E3).
- Stoly a uložené atypy nemají náhled. Nově má obrázek každý druh (E3).
- Nápověda `nabytek.md` a `stoly.md` popisuje staré rozhraní. Přepisuje se v každé etapě s tím, co mění.

## 3. Průzkum praxe

Převzaté jsou jen principy, žádná grafika.

- **Polyboard:** nejdřív se vybere vnitřní prostor (zmodrá), pak díl; okno se ptá na počet, polohu a druh
  ([základní návrh](https://wooddesigner.org/help-centre/polyboard-basic-design/)). Úchytky a nohy jsou kování
  z knihovny s bodem na ploše desky, vlastní 3D model jde přidat jako doplněk
  ([kování a 3D doplňky](https://wooddesigner.org/help-centre/polyboard-handles-specialist-fittings-3d-accessories/)).
- **Blum konfigurátor:** police a příčky se přetahují na místo
  ([popis](https://www.blum.com/cz/cs/services/planning-construction-product-selection/cabinet-configurator/)).
- **Microvellum:** ze seznamu se vybere dělení, pak se určí otvor
  ([návod](https://intercom.help/microvellum-knowledge-base/en/articles/14858465-tutorial-modifying-opening-splitter-subassemblies)).
- **Mozaik:** záložka Interior pro vnitřek a nástroj Split na vybraný otvor
  ([podpora](https://mozaik.support.cyncly.com/hc/en-us/articles/44831885477905)). Stránku se nepodařilo otevřít, je to
  z úryvku ve vyhledávání.
- **Cabinet Vision:** editor sekcí s přepážkami ([fórum](https://www.woodweb.com/cgi-bin/forums/cad.pl?read=798583)),
  jen odpověď uživatele, ne výrobce.
- **PRO100:** úchopy a kóty u vybraného prvku
  ([rychlý start](https://www.scribd.com/document/407870615/PRO100-quick-start-pdf)). **imos:** knihovny kování
  ([skříně](https://imos3d.com/en/industries/cabinet/)), postup veřejně nepopsaný. **Ardit Designer:** nic veřejného
  jsme nenašli.

Společný základ: nejdřív vybrat otvor nebo desku, pak nabídnout jen to, co tam patří. Doplněk drží na ploše s odstupy
od hran. Z toho vychází zúžená nabídka a umístění dílů z AI.

## 4. Rozhodl Code (k potvrzení)

1. Přidat a Nastavit jsou dvě záložky, ne jeden dlouhý seznam. Dosavadních osm skupin z 17. 12. se do nich rozdělí.
2. Otevřená je vždy jedna skupina. Na okně 1366 × 768 se většina vejde celá;
   nejdelší (nastavení čalounění) se posune asi o půl výšky.
3. Úzká paleta ikon zůstává jako zkratka s deseti nejčastějšími funkcemi.
4. Smazat je koš v hlavě panelu, na stejném místě u každé vybrané věci.
5. Usazení dvířek je ve Vzhledu čel, profil kolem korpusu v Lištách, protože se nastavují pro celou skříň.
6. Klik na druh nábytku rovnou drží kus pod kurzorem; míry jdou změnit před umístěním i po něm.
7. Díl z AI drží na ploše dílce a jede s ním. Řada a souměrnost jsou samostatné kusy, ne nový druh dílu.
   Hostitel se dá změnit i dodatečně („Na čem drží“).
8. Posuvné dveře mají vlastní stránku, protože zakrývají celou skříň, ne jednu přihrádku.
9. Obrázky mají stejný jazyk jako dnes: šedé stojí, modré se přidá. Nakreslené jsou znovu, ve stejném pohledu.

## 5. Etapy (každá asi jeden den práce Code)

| E | Co přinese | Soubory | Formát dat |
| --- | --- | --- | --- |
| **1** | Kostra Přidat / Nastavit, výběr zúží nabídku, celý Vnitřek, deska k příčce, zdvojení, srovnat, hledání | `cabinet-panel/CabinetPanel.tsx`, `groups*.tsx`, nové `add-panel.tsx`, `pics-add-*.tsx`; `cabinet-editor/face-tool.ts`, `editor-input.ts`, `palette-groups.ts` | ne |
| **2** | Čalounění, doplňky i na bok a příčku, výřezy a hrany obrázkem; Nastavit desku | `cabinet-editor/EditorProps.tsx`, `UpholsteryFields.tsx`, `FittingProps.tsx`, `BoardShape.tsx`; `cabinet-panel/upholstery-tiles.tsx` | ne |
| **3** | Nový kus nábytku, stoly obrázkem s vlastní paletou, lavice, pult, volná deska, židle | `ui/furniture/FurnitureMenu.tsx`, `cabinet-editor/TableProps.tsx`, `CabinetIntro.tsx`; jádro `cabinet/table-templates.ts` a šablony lavice a pultu | ne (lavice a pult = šablony z dnešních dílů) |
| **4** | Díly z AI: knihovna, ruční umístění na každou desku s náhledem, předměty v editoru, otočení, zrcadlení, počet, „Nechat AI vymodelovat…“ | `ui/library/furniture/OwnTemplates.tsx`, `ui/item`, nový nástroj na ploše editoru; jádro `item/side-face.ts`, `commands/item/place.ts` | nejspíš ne, viz oddíl 6 |
| **5** | Čela, vzhled, úchytky, sokl, lišty, šikmina a tyč s řezem v nové podobě; materiály, kóty, výpisy | `cabinet-panel/groups-fronts.tsx`, `groups-look.tsx`, `groups-shape.tsx`, `groups-adv.tsx`, `sliding.tsx`, `cabinet-editor/RailProfile.tsx` | ne |
| **6** | Sestava, pracovní deska a vestavby obrázkem | `ui/assembly-editor/AssemblyPanel.tsx`, `AssemblyWorktops.tsx`, `SharedDetail.tsx`, `cabinet-editor/SpaceAppliance.tsx` | ne |
| **7** | Nové funkce: výklop a sklopná dvířka, LED pásek, nohy a podnož z AI pro skříň, lavici a sestavu, různé odsazení podnože | jádro `cabinet/types.ts`, `fronts.ts`, `fittings.ts`, `legs.ts`, `item-template/furniture-part.ts` | **ano**, jedno zvýšení čísla |

Každá etapa jde za jeden společný přepínač `?flags=`. Starý panel zůstává, dokud nejsou hotové etapy 1 až 6.
Obrázky, na které ještě nedošlo, vedou do dnešních polí, takže se mezi etapami nic neztratí.

## 6. Co je potřeba doplnit v jádře

- **Hotové, chybí jen ovládání** (etapy 1 až 6): výsuvné police, různé zásuvky, kolečka a nožky, trojúhelníková
  podpěra, volná deska, zvýšená deska pultu, rozpětí polic, ohyb části hrany, rohy pracovní desky, digestoř, kóty
  po dílcích, výkres samotné skříně, nový a smazaný styl čela, klipy lišty, profil podnože a tloušťka desky stolu.
- **Doplňky na bok a příčku (E2):** háčky a lišta se dnes počítají jen na přední plochu desky. Doplnit stranu desky
  (u čalounění už je) a výpočet na bočních plochách. Nepovinný údaj, ověřit, zda zvedne číslo formátu.
- **Lavice a pult (E3):** chybí šablony. Lavice = skříňka, opěrák a dvě čalounění; pult = skříňka a zvýšená deska.
- **Pracovní deska na jediné skříňce (E6):** program sestavu založí sám, uživatel ji nemusí řešit.
- **Díl z AI na ploše (E4):** `item.place` umí svislou plochu dílce, ale jen vnější stranu a bez otočení v ploše.
  Doplnit otočení (úhel už v datech je) a vnitřní stranu. Vnitřní strana je nová volba, ověřit, zda zvedne číslo
  formátu. Míry dílu jsou parametry kusu, zvětšit jde hned. Počet a souměrnost = několik kusů jedním krokem Zpět.
- **Zaoblený a vlastní tvar desky stolu (E3):** obrys dílce jádro umí. Ověřit, že ho změna rozměrů stolu nepřepíše;
  kdyby přepsala, bude tvar součástí stolu a formát dat se zvýší o 1.
- **Výklop (E7):** pant má dnes jen stranu vlevo a vpravo. Doplnit nahoře a dole, značku v pohledu a otevření ve 3D.
- **LED pásek (E7):** nový druh doplňku na desce, délka podle desky, řádek ve výpisu.
- **Nohy a podnož z AI mimo stůl (E7):** nové použití vlastního tvaru vedle úchytky, podpěry a čalounění; podnož
  přestane být jen pro stůl. Tím vzniknou i nohy lavice a sestavy.
- **Poloha podnože (E7):** dnes jedno odsazení od hran; doplnit zvlášť konce a boky.
- **Úchytka z AI (E7):** neumí rotační tvar, trubku, přechod ani odečítání. Do té doby takový tvar panel u úchytek
  nenabídne a řekne proč; jako ozdobný díl položit půjde.

## 7. Kontrola makety

Snímky všech stavů a stránek skupin na 1366 × 768 (světlý vzhled), vybrané stavy v širokém panelu, v tmavém
vzhledu a na šířce 390 a 720 bodů. Žádný text není oříznutý a stránka se neposouvá do strany. Skript klikl postupně na
563 tlačítek panelu bez chyby. Soupis byl porovnán s podrobným soupisem koordinátora z 25. 12. (kód main 3a2fc3b31). Kresba na ploše je zjednodušená: ukazuje náhled a přichycení, ne přesné chování programu.
