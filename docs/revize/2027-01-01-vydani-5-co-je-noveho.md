# Co je nového ve vydání 5

> Text k vydání 1. 1. 2027. Zkoušeno na souborech z vydání 1 až 4 a na vymyšleném podkroví.

**Než začneš:** ulož si kopii rozdělaného souboru `.bim`. Co jednou uložíš ve vydání 5, starší vydání 4 už neotevře.
Soubory z vydání 1 až 4 se otevřou samy, nic se v nich neztratí.

**Používáš most k AI?** Nové chování začne platit, až ho aktualizuješ: ve složce BIM-light spusť `git pull --ff-only`
a `npm install`, potom spusť Claude Code znovu. Se starým mostem AI soubor z vydání 5 neotevře.

## Nové

- **Venkovní žaluzie, předokenní roleta a screen** (stínicí látka). Vybereš okno a ve *Vlastnosti › Stínění* zvolíš druh.
  Program spočítá kastlík i výřez v zateplení a předem řekne, jestli klesne světlá výška okna. Jedním tlačítkem to nastavíš
  celé fasádě. Kastlík je v půdorysu, řezu, na pohledu i ve 3D.
- **Výpis stínění** s objednací mírou: *Obsah › Výkazy › + › Stínění oken*. Do výpisu oken si můžeš přidat sloupec
  *Stínění*.
- **Skrýt čáru:** klikneš na rušivou čáru v půdorysu, řezu nebo pohledu a zmizí jen v tomto výkresu. Se Shiftem zmizí jen
  kus mezi průsečíky. Štítek *Skryté čáry* vpravo dole je umí ukázat a vrátit. Model ani výkazy se nezmění.
- **Kóta je vidět od prvního kliku.** Vybraný líc je označený, kóta jde za myší a nad druhým lícem ukáže budoucí míru.
  Platí v půdorysu, řezu i pohledu.
- **Uložený pohled poznáš podle rámečku.** Okno s uloženým pohledem má světlý rámeček a štítek, že se zobrazení mění jen
  tady. Pracovní okno zůstalo bez rámečku.
- **Uložit jako nový styl…** jde i z řezu a z fasády. Styl pak vybereš v jiném výkresu v poli *Sada*.
- **Beton a ocel v řezu:** betonový trám a sloup mají šrafu a barvu svého materiálu. Kříž zůstal jen dřevu.
- **Filtr ve výkazech** vypisuje stav česky: „jen stávající, nový“.
- **Export IFC** zapíše stínění oken jako samostatné prvky.
- **Základový pas po oblouku** se počítá rychleji.
- **AI přes most** dostane obrázek výkresu rychle, i když je program v prohlížeči na skryté záložce. Umí i otevřený řez.

## Zkontroluj v rozdělaném projektu

Po otevření se samo změní tohle. Jsou to opravy, kreslit znovu není třeba nic:

1. **Výkaz stěn a materiálů stěn.** Zeď rozdělená po výšce na víc dílů končí tam, kde jsi ji rozdělil. Dřív mohl díl
   přesáhnout přes sousední a materiál se počítal navíc. V ukázkovém domě kleslo množství minerální vaty z 95 na 90 m²
   a sádrokartonu ze 153 na 148 m². Pokud jsi podle výkazu objednával, přepočítej to.
2. **Výkaz desek v podkroví.** Zeď nebo příčka, která sahá do stropu, z něj vyřízne sádrokarton i vatu. Objem stropu proto
   klesne, na zkušebním domě o 4 %. Plocha se nemění.
3. **Řezy podkrovím.** Příčka ve stropu je plná a čáry stropu přes ni nejdou. Zeď u kraje stropu v nároží končí
   pod izolací a už ji neproráží.
4. **Trám zdí pod střechou.** Ve zdi zůstane otvor jen v průřezu trámu a zdivo nad ním pokračuje. Dřív nad vaznicí zůstávala
   mezera až ke střeše. Objem zdí se tím změní o desetiny procenta.
5. **Vikýř.** Strop pod střechou s malým sklonem končí svisle i ve 3D a ve výkazu. Stěny u boku vikýře končí u líce té,
   která tam stojí. Na fasádě tím zmizí tenký klín pod střechou vikýře.
6. **Kaslík u boční zdi vikýře:** strop k němu dojde bez díry.
7. **Betonové trámy, věnce a sloupy** mají místo kříže šrafu. Starší výtisky se proto budou od nových lišit.
8. **3D:** zdi pod střechou mají nakreslené i hrany žlabu pro pozednici a vaznice. Tvar zdi je stejný.

Místnosti, jejich plochy, výpisy oken a dveří a výkazy krovu se ve zkoušce nezměnily.

## Na co si dát pozor

- **Příčka vyšší než strop,** která není připojená ke střeše, má nad stropem v řezu jen prázdný obrys. Připoj ji ke střeše,
  nebo ji sniž.
- **Betonový trám v hrubé podrobnosti** má v řezu jen obrys bez šrafy.
- **Mezi příčkou a čelem vikýře** zůstává nad nízkou zdí mezera asi 40 mm.
- **Délková kóta v řezu** se chytá líců a hran prvků, na hranici vrstvy uvnitř stropu nebo střechy ne. Výšková kóta
  vrstvy umí. Dřív ji řez nabídl a při vložení skončila chybou.
- **Kastlík se do nosné zdi bez zateplení nevejde.** Program nabídne přiznaný kastlík v ostění a napíše, o kolik klesne
  světlá výška okna.
- **Skrytá čára se po větší změně prvku znovu ukáže.** Štítek to napíše. Jinou čáru program místo ní neskryje.
