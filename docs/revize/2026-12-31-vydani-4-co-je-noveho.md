# Co je nového ve vydání 4 (návrh)

> Návrh textu k vydání, stav k 31. 12. 2026 (`ec44c3254`). O vydání rozhoduje uživatel.

**Než začneš:** ulož si kopii rozdělaného souboru `.bim`. Co jednou uložíš ve vydání 4, starší vydání 3 už neotevře.
Soubory z vydání 1 až 3 se otevřou samy, nic se v nich neztratí.

## Nové

- **Podhled v podkroví** vede po krokvích, s vodorovnou částí pod kleštinami nebo s předstěnou. Smazání podhledu vezme
  i předstěny, které postavil.
- **Podhled popsaný slovy:** napíšeš, co chceš, a AI ho navrhne. Potřebuje tvůj klíč, nebo si zkopíruješ zadání.
- **Kaslík na trám** jako jeden prvek, pod rovným stropem i na zlomu se šikminou. Jde s trámem,
  odsazení, šířka, dno, skladba i čela jdou nastavit.
- **Strop napojený na šikmou střechu** končí u stěny, sousedního stropu nebo na okraji střechy. Otvor ve stropu platí i pro
  část, která se ke střeše prodloužila.
- **PDF bez výkresu:** projekt, který výkres nemá, si ho založí z toho, co je v okně.
- **Výkresy** jdou zkopírovat a kresba přesunout na jiný výkres. Seznam výkresů má datum a změnu.
- **Celý dům** jde otočit a posunout se všemi podlažími bez vybírání.
- **Přečíslování místností** celého podlaží v řadě.
- **Ctrl+Z při kreslení** vrací poslední bod. Projekt vrací, až když nic rozkresleného není.
- **Číselné pole spočítá výraz:** napiš `1200+300` a Enter.
- **Volné zábradlí** bere napsanou délku a úhel. **Přesunout** jde spustit klikem.
- **Kóty:** nabídka Kóta má *Celou stěnu*, vybrané otvory okótuje jedno tlačítko. Čísla krátkých kót se nepřekrývají.
- **Hledání v nápovědě** funguje bez háčků a v jakémkoli tvaru slova.
- **Výkazy:** plocha krytiny střech, oplechování atiky. Nový výkaz nepočítá bourané prvky.
- **Kontrola modelu** najde rohy, které se rozešly, a nehlásí zeď stojící v otvoru jiné zdi.
- **Export IFC** má vpusti plochých střech, adresu stavby a stavebníka.
- **Místní úpravy zobrazení** si pamatuje styl: přepnutí stylu je odloží a návrat vrátí. Pravidla grafiky platí i v řezu
  a ve 3D.
- **Převzetí nastavení** z jiného projektu nepřepíše vlastní položky projektu.
- **Křížový přepínač č. 7** má značku podle IEC 60617.

## Zkontroluj v rozdělaném projektu

Hned po otevření:

1. **Výkaz stropů v podkroví.** Napojený strop už nepočítá část, která dřív přečnívala před fasádu nebo přes sousední
   strop. Na zkušebním domě ubylo 28 % plochy. Pokud jsi podle výkazu objednával, přepočítej to.
2. **Vikýř.** Spodní vrstvy střechy končí u stěny a v přesahu zůstávají jen krokve. Čelo a boky mají ve výkazu menší plochu,
   přesah střechy je zvlášť. Okap vypadá jinak v řezu i na fasádě.
   Hlavní střecha má nad stěnami mimo strop zase celou skladbu, její objem se proto změní.
3. **Řezy podkrovím.** Vata stropu a střechy je jedna plocha bez čar uvnitř. Ručně dokreslené záplaty smaž.
4. **Fasáda.** Stejné zdi nad sebou jsou jedna plocha bez čáry mezi podlažími.
5. **Pravidla grafiky.** Pravidlo, které dřív působilo jen v půdorysu, teď mění i řez a 3D.
6. **Oplechování atiky** přibude jako řádek i ve starých výkazech a zvětší jejich Celkem.
7. **Slunce podle data** se v projektu s polohou v S-JTSK pootočí ke skutečnému severu.
8. **Razítko.** Stavba je *Název stavby* z informací o projektu; když chybí, název projektu.
9. **Výkazy s bouranými prvky.** Tvoje dosavadní výkazy je počítají dál a napíšou to. Nové je nepočítají.

Až po první úpravě stěn na podlaží:

10. **Podlahy ve dveřích.** U nové zdi v otvoru staré zdi přibude podlaha ve dveřích, na jedny dveře kolem 0,1 m².
   Program napíše, které podlahy a o kolik.
11. **Kleštiny v otvoru vikýře** zmizí při přepočtu krovu, program to napíše. Zamčené zůstanou.

## Na co si dát pozor

- **Plocha místnosti pod šikminou** se změní, i když posuneš jen otvor ve střeše pod vikýřem nebo ubereš vrstvu střechy.
  Počítá se od výšky 1,30 m a ta hranice se tím posune.
- **Objem místnosti** se počítá k vršku podlaží, když strop kryje jen část místnosti. Může být o pár procent větší.
- **IFC s vpustmi** zatím nikdo neotevřel v Revitu ani v Archicadu.
- **Otočení celého domu** neotočí směr spár dlažby.
