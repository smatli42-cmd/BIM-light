# BIM-light – příručka vzhledu

Katalog stavebních dílů rozhraní. Novou funkci z nich poskládej bez nové makety; kdy maketa potřeba je, říká
poslední kapitola. Podklad: revize rozhraní R0–R7 a sestava okna, kterou uživatel schválil 2026-12-17
([maketa](https://claude.ai/artifact/C9sxwSED1dQn67StPdgmWq), záložka Schváleno).

Při rozporu platí rozhodnutí uživatele v `STAV-rozhrani.md` a `koncepce-rozhrani.md`. Ikony řeší koncepce, část 6a;
kreslicí plochy `standard-rucni-kresleni.md`.

**Stav dílů.** Značka u názvu říká, kde díl je:

- **[kód]** – je v `main`.
- **[R1]** – `ui/kit/` (`Button`, `Menu`, `Dialog`) a `styles/kit.css` z etapy R1, v `main` od 2026-12-17; používej je.
- **[R2]–[R7]** – přijde s danou etapou. Rozměry už platí; mimo svou etapu díl nezakládej.

Rozměry bez jednotky jsou v rem.

## 1. Pravidla pro všechno

1. Rozměry, barvy, písmo a zaoblení jen z `styles/theme.css`. Pevnou barvu a písmo zastaví `tools/css-tokeny.test.mjs`.
   Šířky a mezery, pro které proměnná není, piš v rem. V px jen čára 1–2 px a stín.
2. 1 rem = 12 px při velikosti Střední. Uživatel ji mění od 0,85 do 1,3, proto text nesmí být v boxu s pevnou výškou v px.
3. Každou obrazovku zkontroluj v okně 1366 × 768, ve světlém i tmavém motivu a při velikosti Velké. Písmo v CI je širší.
4. Jedna věc má jedno místo a jeden název. Text je krátký, česky, bez zkratek z kódu.
5. Volby otevírá levý klik. Pravý klik smí být jen zkratka k témuž.
6. Vybrané je vždy `--accent`. Samotná barva nestačí, přidej text, ikonu nebo tučné písmo.
7. Tlačítko bez textu má `aria-label` a bublinu „název – zkratka“. Vše jde ovládat klávesnicí, fokus je vidět.
8. Zašedlé tlačítko jen když uživatel může příčinu sám odstranit (nic není vybráno). Nehotovou funkci neukazuj.

### Proměnné

| K čemu | Proměnné |
|---|---|
| Plochy | `--bg` okno pod panely, `--surface` panel a lišta, `--surface-2` otevřená sekce a pruh, `--field` pole, `--btn` tlačítko |
| Text | `--ink` běžný, `--muted` vedlejší, `--heading` nadpis |
| Čáry | `--line` uvnitř panelu, `--line-strong` mezi částmi okna, `--field-line`, `--btn-line` |
| Výběr | `--accent` plné vybrání, `--accent-ink` text na něm, `--accent-soft` jemné vybrání, `--accent-ring` fokus |
| Stavy | `--danger` + `--danger-soft` chyba, `--warn` upozornění, `--ok` v pořádku, `--hover` najetí |
| Výšky | `--h-sm` 2,6 lišta a záložka, `--h` 3,2 panel a okno, `--h-lg` 3,6 hlavička |
| Ikony | `--icon` 2 běžná, `--icon-lg` 2,4 v řádku sekce, 1,6 v seznamu |
| Mezery | `--gap-1` 0,4 ikona a text, `--gap-2` 0,8 uvnitř řádku, `--gap-3` 1,2 mezi řádky, `--gap-4` 1,6 okraj okna |
| Písmo | `--fs-xs` 1,1 popisek ikony, `--fs-sm` 1,2 lišta a vedlejší text, `--fs` 1,3 panel, `--fs-lg` 1,5, `--fs-xl` 1,7 nadpis |
| Zaoblení | `--r-sm` řádek nabídky a záložka, `--r` tlačítko a pole, `--r-lg` nabídka a okno |
| Stíny | `--shadow-1` nabídka a vysunutý panel, `--shadow-2` okno |

Pro náhled kresby na bílém papíře jsou `--preview-bg` a `--preview-ink`; barvy dat (materiál, pero) nejsou vzhled.

## 2. Tlačítko [R1]

`Button` z `ui/kit/Button.tsx` (třídy `.btn`, `.btn-primary`, `.btn-danger`, `.btn-link`). Výška `--h`, v liště a v hustém
panelu `small` (`.btn-sm`) = `--h-sm`.

| Druh | Kdy |
|---|---|
| `primary` | hlavní akce, nejvýš jedna v okně: Hotovo, Použít, Vytvořit |
| `normal` | všechno ostatní, co něco udělá |
| `danger` | smazání; červený obrys, ne plná barva |
| `link` | jen přechod jinam („Upravit ve stylu…“), nikdy akce |

- Text je sloveso nebo název výsledku, 1–3 slova. Tři tečky, když se otevře další okno; šipka ▾, když se otevře nabídka.
- Řada tlačítek se zalomí (`btn-row`). V okně je hlavní akce úplně vpravo.
- Přes celou šířku panelu nejvýš jedno. Občasné akce dej jako řádky do sekce (kapitola 5).

## 3. Ikonové tlačítko

**Samostatná ikona [kód]** – `IconButton`. Bez rámečku, podklad `--hover` při najetí, zapnuté `--accent`. Použij ho, kde je
akce známá z ikony (zavřít, zpět, oko) nebo se opakuje v řádku. Když si význam nejsi jistý, dej text.

**Nástroj v paletě [R3]** – dva sloupce pod nadpisy skupin, tlačítko 3,1 × 2,75, ikona 1,9. Nový nástroj patří do jedné ze
skupin Modelovat, Dokumentovat, Kreslit 2D. Když je to varianta jiného nástroje, zařaď ho do jeho rodiny: v nízkém okně se
rodina schová pod jednu ikonu s trojúhelníkem. Vlastní paletu uvnitř plátna nedělej.

**Příkaz nad výkresem [R4]** – ikona a pod ní název (`--fs-xs`), šířka aspoň 4,7, řádek 4,5. Varianty jednoho příkazu dej
pod ▾. Nové samostatné tlačítko přidej, jen když se příkaz používá denně; jinak patří pod existující ▾.

## 4. Segmentový přepínač [R1]

Třída `.seg` (`styles/controls.css`, vybrané tlačítko má `aria-pressed`): tlačítka vedle sebe v jednom rámečku, vybrané plně `--accent`.

- Pro 2–4 krátké volby, z nichž platí právě jedna a uživatel je chce vidět najednou: Na šířku / Na výšku, Tahle stěna / Celý typ.
- Víc voleb, dlouhé texty nebo seznam, který poroste = rozbalovací výběr. Ano / ne = zaškrtávací pole.
- Víc voleb zapnutých současně („Co jde vybrat“) = štítky: malá tlačítka, zapnutý má rám `--accent` a podklad `--accent-soft`.
- Celá šířka panelu, nebo tak široký, jak chce text. Nezalamuje se; když se nevejde, použij rozbalovací výběr.

## 5. Sekce panelu [R5, R7]

Info box vlevo i panel editoru jsou seznam sekcí pod sebou, jako schválený panel skříně.

- **Hlavička panelu:** ikona 2,8 na podkladu `--accent-soft`, název `--fs-xl`, pod ním druh nebo stav v `--muted`.
- **Řádek sekce:** celý je tlačítko, výška 4,4, okraj 1,25. Vlevo ikona `--icon-lg` (u tvarů malý obrázek 3 × 3), název
  v `--heading`, pod ním **souhrn toho, co je nastavené** („80 mm, zapuštěný“), vpravo šipka. Oddělit `--line`.
- **Otevřená sekce:** podklad `--surface-2`, mezera mezi řádky `--gap-3`. Po startu otevři tu nejpoužívanější.
- Souhrn piš hodnotami, ne slovem „nastaveno“. Nejvýš dva řádky.
- Nejvýš 8 sekcí. Pořadí podle toho, jak se věc navrhuje: rozměr, skladba, vzhled, podrobnosti.
- Sekce do sekce nevkládej. Když je obsahu moc, rozděl ho, nebo otevři okno.
- Občasné akce jsou řádky ikona + text bez rámečku („Označit všechny stěny“).

Dokud R5 není hotová, v info boxu používej dnešní sekci `.ib-section` s `.ib-toggle` **[kód]** a nic nového nezakládej.

## 6. Řádek „popisek – pole“ [R1]

Třída `.field-row` (v info boxu `.pi-row`): popisek vlevo do `min(11rem, 42 %)`, pole vpravo přes zbytek, výška `--h`,
mezera `--gap-2`. Úzký panel s dlouhými popisky přepíše šířku proměnnou `--label-w`.

- Popisek je podstatné jméno bez dvojtečky. Jednotka stojí za polem v `--muted`.
- Číslo: Enter nebo odchod z pole potvrdí, Esc vrátí. Malý počet (police, přihrádky) má tlačítka − a +.
- Rozměry, které patří k tvaru, dej kolem obrázku tvaru (okraje listu, dolištování), ne pod sebe.
- Dvě pole na řádek jen u dvojic typu šířka × výška. Dlouhý text a výběr s obrázkem jdou přes celou šířku pod popisek.
- Zděděnou hodnotu ukaž v `--muted` s tím, odkud je („podle hladiny“).

## 7. Rozbalovací výběr

| Podoba | Kdy |
|---|---|
| `<select>` [kód] | pevný krátký seznam textů: měřítko, fáze |
| tlačítko ▾ + nabídka `.menu` [R1] | v liště, nebo když má seznam na konci akci („Nová sada…“) |
| tlačítko se vzorkem ▾ [R5] | typ, materiál, šrafa: vzorek 3,2 × 2,2, název, ▾ přes celou šířku panelu |

- Nabídka (`MenuItem`, `MenuSep`, `MenuHead` z `ui/kit/Menu.tsx`): řádek výšky `--h` = ikona · text · zkratka · ›, vybraný řádek `--accent`.
- Od 5 řádků rozděl čarou nebo nadpisem. Od 12 přidej hledání.
- Nabídka se vejde do okna: nahoru nebo doleva, když dole či vpravo není místo, a pak posuvník. Zavře ji Esc a klik vedle.
  Umístění u okraje `ui/kit/Menu.tsx` zatím samo nedělá; řeší ho nabídka, která to potřebuje.

## 8. Okno a editor

**Okno [R1]** – `Dialog` z `ui/kit/Dialog.tsx`: hlavička s názvem a ×, obsah, patička (vlevo vedlejší akce, vpravo Zrušit
a hlavní).

| Velikost | Kdy |
|---|---|
| `sm` do 48 rem | potvrzení, jedna až tři hodnoty |
| `md` do 90 rem | seznam s akcemi: šablony, verze |
| `lg` 94 % šířky | tabulka nebo seznam + obsah + vlastnosti: Nastavení zobrazení, Editor typů |

- Okno otevři jen kvůli potvrzení nebo složitému nastavení. Co jde nastavit při pohledu na výkres, patří do info boxu.
- Esc, × a klik vedle okno zavřou. U rozpracovaného formuláře nastav `modal`, ať ho klik vedle nezavře.
- Potvrzení smazání řekne, co zmizí a kolik toho je. Když jde krok vrátit přes Zpět, neptej se.

**Editor [R7]** – samostatná plocha s kreslením je záložka ve stejném okně programu, ne nová obrazovka.

- Nástroje do společné palety, vlastnosti do info boxu, hladiny do panelu Vrstvy. Mění se jen obsah.
- Nad kresbou jeden řádek 3,5: vlevo název nebo přepínač pohledů, vpravo nejvýš dvě akce a „Další ▾“.
- Změna, která platí hned, nemá Hotovo. Tlačítka Zahodit / Hotovo jen tam, kde se úpravy potvrzují najednou (Editor 2D).

## 9. Záložky

**Záložky pohledů [R2]** – jeden rámeček výšky `--h-sm`: ikona druhu 1,3 · `--gap-1` · název · ×. Otevřená plná `--accent`,
otevřená v druhém okně `--accent-soft` s rámem `--accent`. Záložka se zúží nejníž na 10,5 rem, zbytek je v „+N ▾“ s celými názvy.

**Záložky v panelu [kód]** – `.content-tabs`: text s podtržením, vybraná `--accent`. Pro 2–4 části jednoho panelu (Projekt,
Pohledy, Výkresy). Víc částí = dlaždice s ikonou po třech v řadě, jako Knihovna **[R6]**.

Záložka přepíná obsah, nikdy nespouští akci a nemění model. Volba hodnoty patří do segmentového přepínače.

## 10. Prázdný stav [kód]

Jedna věta v `--muted` (třída `.muted`) na místě, kde bude obsah: co tu bude a jak to vznikne. Bez ikony a rámečku.

- „Zatím žádný výkres. Pusť sem pohled, nebo otevři Organizátor.“ Když jde začít jedním klikem, přidej běžné tlačítko.
- Hledání bez výsledku: „Nic takového tu není.“ a tlačítko Zrušit hledání.
- Info box prázdný není nikdy: bez výběru ukazuje otevřený pohled nebo výkres **[R5]**.

## 11. Hlášení

Vždy napiš, co se stalo a co s tím. Bez kódu chyby, viny a omluv.

| Druh | Podoba | Kdy |
|---|---|---|
| U pole [kód] | řádek pod polem, `--fs-sm`, `--warn` (`.ib-warn`); neplatná hodnota `--danger` | špatná nebo podezřelá hodnota |
| Ve výkresu [kód] | pruh v rohu okna, podklad `--danger-soft`, rám `--danger`, po kliku seznam (`SkippedNotice`) | něco se nevykreslilo |
| Krátká hláška [kód] | `s.toast(text)`, chyba `s.toast(text, 'bad')` | výsledek akce, kterou uživatel právě spustil |
| Pruh nahoře [kód] | `.safe-banner`, `role="alert"`, jedna věta a tlačítko nápravy | obnova po pádu, bezpečný start, poškozený projekt |

- Neplatnou hodnotu nepřepisuj potichu: nech ji v poli a řekni proč („Nejvýš 600 mm, jinak nevyjde zásuvka.“).
- Nabídni opravu, když ji program umí („Odemknout kótu“). Upozornění nic neblokuje.
- Úspěch, který je vidět ve výkresu, nehlas.

## 12. Kam novou věc dát

| Co přidávám | Kam |
|---|---|
| nový druh prvku | nástroj v paletě, sekce v info boxu |
| úprava vybraného prvku | příkaz nad výkresem, nejčastěji pod existující ▾ |
| vlastnost prvku nebo pohledu | pole v odpovídající sekci info boxu |
| materiál, typ, šablona, symbol | Knihovna vpravo |
| nastavení celého projektu nebo programu | Nastavení ▾, skupina Projekt nebo Program |
| práce se souborem | Soubor ▾ |

Nové tlačítko do horní lišty ani novou sekci do pravého pruhu nepřidávej; to je změna rozvržení a chce maketu.

## 13. Kdy je potřeba nová maketa

Stačí tahle příručka, když nová věc jde složit z dílů výše: pole, sekce, položka nabídky, nástroj, okno `sm` nebo `md`.

Maketu ke schválení dělej, když přibývá:

- nový druh okna nebo editoru, nebo okno `lg` s vlastním rozvržením,
- nový typ panelu, lišty nebo pruhu, nová sekce vpravo, nové tlačítko v horní liště,
- obrázek, kterým se něco ovládá (klikací čelo skříně, pole kolem tvaru) a ještě není u podobného prvku,
- cokoli, co tenhle katalog nepokrývá, nebo by kvůli tomu muselo přibýt nové proměnné v `theme.css`.

Maketa má nejvýš dvě varianty a doporučení, ukazuje okno 1366 × 768 a oba motivy. Grafický návrh dělá Fable, kód podle
schválené makety pak jiný model. Schválený nový díl se připíše sem, jinak se příště bude vymýšlet znovu.
