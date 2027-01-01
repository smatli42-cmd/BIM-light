# Co je nového ve vydání 6

> Zkoušeno na souborech z vydání 1 až 5 a na vymyšleném podkroví.

**Než začneš:** ulož si kopii rozdělaného souboru `.bim`. Co jednou uložíš ve vydání 6, starší vydání 5 už neotevře.
Soubory z vydání 1 až 5 se otevřou samy, nic se v nich neztratí.

**Používáš most k AI?** Nové chování začne platit, až ho aktualizuješ: ve složce BIM-light spusť `git pull --ff-only`
a `npm install`, potom spusť Claude Code znovu. Se starým mostem AI soubor z vydání 6 neotevře.

## Zkontroluj v rozdělaném projektu

Po otevření se samo změní tohle. Kreslit znovu není třeba nic:

1. **Zeď pod pozednicí.** U zdí připojených ke střeše končí zdivo rovně pod pozednicí, izolace a obklad jdou až pod bednění
   a místo kolem pozednice vyplní izolace. Změní se řezy i výkaz: na zkušebním podkroví přibylo 21 % izolace a ubyla 4 %
   zdiva. Chceš-li někde původní podobu, vyber zeď a ve *Výška a úroveň* zvol *Nosná vrstva u pozednice: ke sklonu*.
   **Složil sis tenhle detail ručně** ze samostatného pásu vaty? Zůstane, jak je. Když zeď připojíš ke střeše, pás smaž,
   jinak bude izolace ve výkazu dvakrát.
2. **Kaslík s ocelí jen v části délky** je širší jen u oceli, jinde se zúží podle trámu. Dno zůstane stejně vysoko.
3. **Objem místnosti,** kterou rovný strop kryje jen z části, je přesnější (ve zkoušce o 4 % menší). Světlá výška se píše
   rozsahem, třeba 2 700–3 000. Plochy místností se nezměnily.
4. **Klempířské prvky.** Závětrná lišta a čelní prkno vikýře jsou jen na volných hranách. Hrana, kterou vikýř navazuje na
   hlavní střechu, se už nepočítá.
5. **Řezy podkrovím** jsou čistší: příčka vyřízne u kaslíku i vatu šikminy, zeď v nároží neprorazí izolaci a uvnitř vrstev
   střechy nejsou silné čáry navíc.
6. **Podhled pod boční zdí vikýře** jde u vikýře v líci fasády dál až k jejímu vnitřnímu líci a zeď začíná nad ním. Dřív
   tam pás sádrokartonu chyběl a desky kaslíku zasahovaly do zdi. Desek a vaty je proto ve výkazu o něco víc.
7. **Roh čela a boční zdi vikýře:** u vikýře v líci fasády chyběl pod šikminou od podlahy kus zdi. Nadezdívka tam teď
   pokračuje až k čelu, ve výkazu přibude trochu zdiva a izolace.

Vzhled uložených sad se nemění.

## Nové

- **Věnec na zdi:** vyber zeď a ve *Vlastnosti* zaškrtni *Věnec*. Má výšku 250, drží se vršku zdi a končí pod pozednicí.
  Beton se ze zdiva odečte a má vlastní výkaz *Věnce na zdech*.
- **Dutý bedněný okap** u vikýře i u celé střechy: svislé čelo z prken, vodorovný podhled a prázdná dutina. Zadáš výšku čela.
- **Rovný podhled ve vikýři:** zaškrtneš ho u vikýře a zadáš světlou výšku. Vzadu sám dojde k šikmině, zavře se čelem, nebo
  naváže na strop ve stejné výšce.
- **Složit zpět na vikýř:** z odpojených dílů je zase jeden vikýř. Vyber kterýkoli díl a klikni na *Složit zpět na vikýř*.
  Funguje i na vikýř odpojený ve starším vydání, musí být pultový.
- **Sada v liště patří oknu, na které se díváš.** Klikneš do řezu a lišta ukazuje sadu řezu. Změníš-li Vrstvy jen v jednom
  pohledu, je to úprava toho pohledu a dá se uložit do sady. Všude se teď píše *sada*, dřív místy *styl*.
- **Stejná šedá pro všechno řezané:** v novém projektu mají ve Studii stejnou výplň stěny, desky, střecha, trámy, základy
  i schodiště. Do staršího projektu ji přidáš podle nápovědy *Sady zobrazení*.
- **Kóty na osu:** nástroj *Kóta* chytí osu okna a dveří, hranici vrstev ve stěně a rám střešního okna. Řada kót se posouvá
  celá, s klávesou **Alt** jen jedna kóta.
- **Skrýt v sadě:** vyber prvky a dej *Skrýt v sadě*. Zmizí ve všech pohledech, řezech i 3D s tou sadou. Zpět je vrátíš
  tlačítkem *Odkrýt*.
- **Čelo kaslíku v šikmině:** u čela kaslíku si zvolíš, jestli k němu dojde rovný strop, nebo šikmina.
- **Směr u kurzoru:** kreslená čára se na vodorovnou a svislou přitáhne, jen když jsi těsně u ní. Roh dlouhé stěny jde
  posunout i o málo.
- **Základy** převezmou při kreslení stav podle pohledu (stávající, nový) a stav hotového základu jde změnit.
- **Žaluzie:** hloubka kastlíku se počítá podle lamely a nabídka ukáže jen to, co se do zdi vejde.

## Na co si dát pozor

- **Kopie podlaží** udělá z vikýře samostatné díly. Složíš je tlačítkem *Složit zpět na vikýř*.
- **Příčka vyšší než strop,** která není připojená ke střeše, může u okapu nebo v nároží vyčnívat nad střechu. Připoj ji.
- **Věnec u betonového stropu** nezapínej, bývá součástí desky.
