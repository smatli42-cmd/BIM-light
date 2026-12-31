# Co je nového ve vydání 4 (návrh)

> Návrh textu k vydání, stav k 31. 12. 2026. O vydání rozhoduje uživatel. Body označené (podmíněně) platí, jen když se
> daná věc do vydání dostane.

**Než začneš:** ulož si kopii rozdělaného souboru `.bim`. Co jednou uložíš ve vydání 4, starší vydání 3 už neotevře.
Soubory z vydání 1 až 3 se otevřou samy, nic se v nich neztratí.

## Nové

- **Podhled v podkroví** vede po krokvích, s vodorovnou částí pod kleštinami nebo s předstěnou. Smazání podhledu vezme
  i předstěny, které postavil.
- **Podhled popsaný slovy:** napíšeš, co chceš, a AI ho navrhne. Potřebuje tvůj klíč, nebo si zkopíruješ zadání.
- **Kaslík na trám** jako jeden prvek, pod rovným stropem i na zlomu se šikminou. Jde s trámem. (podmíněně, zatím za
  přepínačem)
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
- **Přepnutí stylu** předem vyjmenuje místní úpravy, které zruší. Pravidla grafiky platí i v řezu a ve 3D.

## Zkontroluj v rozdělaném projektu

Hned po otevření:

1. **Výkaz stropů v podkroví.** Napojený strop už nepočítá část, která dřív přečnívala před fasádu nebo přes sousední
   strop. Na zkušebním domě ubylo 28 % plochy. Pokud jsi podle výkazu objednával, přepočítej to.
2. **Vikýř.** Spodní vrstvy střechy končí u stěny a v přesahu zůstávají jen krokve. Čelo a boky mají ve výkazu menší plochu,
   přesah střechy je zvlášť. Okap vypadá jinak v řezu i na fasádě.
3. **Řezy podkrovím.** Vata stropu a střechy je jedna plocha bez čar uvnitř. Ručně dokreslené záplaty smaž.
4. **Fasáda.** Stejné zdi nad sebou jsou jedna plocha bez čáry mezi podlažími.
5. **Pravidla grafiky.** Pravidlo, které dřív působilo jen v půdorysu, teď mění i řez a 3D.
6. **Razítko.** Stavba je *Název stavby* z informací o projektu; když chybí, název projektu.
7. **Výkazy s bouranými prvky.** Tvoje dosavadní výkazy je počítají dál a napíšou to. Nové je nepočítají.

Až po první úpravě stěn na podlaží:

8. **Podlahy ve dveřích.** U nové zdi v otvoru staré zdi přibude podlaha ve dveřích, na jedny dveře kolem 0,1 m².
   Program napíše, které podlahy a o kolik.

## Na co si dát pozor

- **Dva napojené stropy vedle sebe bez zdi mezi nimi** se u valby můžou překrýt a výkaz počítá roh dvakrát. Zeď mezi nimi
  připoj ke střeše. (platí, dokud se to neopraví)
- **Řez podkrovím:** na rovné příčce v pozadí může být svislá čára od zlomu stropu k podlaze. (platí, dokud se to neopraví)
- **Zkrácený otvor vikýře:** v úžlabí zůstane pruh bednění kreslený přes vatu. (platí, dokud se to neopraví)
- **Vikýř v líci fasády:** nad parapetem oken je v řezu a ve 3D vidět klín nadezdívky. Je i ve vydání 3. (platí, dokud se
  to neopraví)
- **Plocha místnosti pod šikminou** se změní, i když posuneš jen otvor ve střeše pod vikýřem nebo ubereš vrstvu střechy.
  Počítá se od výšky 1,30 m a ta hranice se tím posune.
- **Objem místnosti** se počítá k vršku podlaží, když strop kryje jen část místnosti. Může být o pár procent větší.
