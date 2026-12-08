---
id: okno-ai
nazev: Okno AI – schodiště zadané slovy
oddil: Začínáme
poradi: 39
---
**Okno AI** (ikona jiskry v pravé liště, sekce **AI**) je rozhovor s AI Claude přímo v programu, bez Claude
Code. Napíšeš zadání slovy – například „v otvoru ve stropě udělej schodiště do L s podestou, ŽB s dřevěným
obkladem“ – a AI ho splní stejnými příkazy, jako máš v programu ty. Geometrii stupňů AI nepočítá: zadá stopu
(kde jsou ramena a podesty) a konstrukci, stupně spočítá program podle ČSN. Zatím umí **schodiště** (etapa K6;
stejná sada nástrojů jako [Most k AI](napoveda:most-k-ai)).

## Jak na to

1. V pravé liště klikni na **AI**. Poprvé se otevře **Nastavení AI**: vlož svůj klíč k API Claude (viz níže)
   a **Uložit klíč**. Volba „Pamatovat si klíč v tomto prohlížeči“ ho uloží jen u tebe; bez ní platí do
   zavření stránky.
2. Napiš zadání a **Odeslat** (Enter; nový řádek Shift+Enter). „Tento otvor“ nebo „tato místnost“ = to, co
   máš právě vybrané – AI dostane podlaží a vybrané prvky jako kontext.
3. AI pracuje na **kopii projektu**: v okně vidíš, co čte a co zadává (řádky › s názvem příkazu), které kolo
   běží a jak dlouho. Výsledek si AI nechá nakreslit a **prohlédne si obrázek** půdorysu – co na něm nesedí,
   opraví sama. Projekt se zatím nemění.
4. Na konci se ukáže **náhled**: půdorys schodiště, n × h × b, výšky po ramenech, nálezy kontroly a seznam
   příkazů. **Potvrdit** zapíše celou dávku do projektu jako **jeden krok Zpět** („AI: …“), **Zahodit** ji
   zahodí beze stopy.
5. Chceš něco upravit? Napiš další větu („podestu o 10 cm širší“) – AI pokračuje na stejném návrhu. Po
   Potvrdit můžeš pokračovat dál („přidej zábradlí na volnou stranu“). **Nový rozhovor** (ikona listu)
   začne znovu a šetří tokeny.

Zkus to na ukázce [hala s otvorem ve stropě](ukazka:schodiste-ai-okno).

## Vlastní klíč k API – jak ho získat

1. Na [console.anthropic.com](https://console.anthropic.com) si založ účet (Claude Console je jiný účet než
   předplatné claude.ai; přihlásit se dá stejným e-mailem).
2. **Billing** – dobij kredit (nejmenší nákup 5 USD). Některé tarify claude.ai (Max, Team) zahrnují měsíční
   kredit API; zda ho máš, zjistíš v claude.ai › Nastavení › Fakturace.
3. **API Keys › Create Key** – klíč (začíná `sk-ant-`) zkopíruj a vlož do Nastavení AI. Celý se ukáže jen
   jednou; v programu pak vidíš jen začátek a konec.
4. Klíč jde kdykoli **Smazat** (Nastavení AI) a v Console zneplatnit.

## Kolik to stojí

Platíš přímo Anthropicu podle spotřeby tokenů (token ≈ ¾ slova). Pod rozhovorem je řádek **Poslední dotaz**:
tokeny vstupu (z toho z mezipaměti) a výstupu a odhad ceny v USD; od druhého dotazu i **rozhovor celkem**. Orientačně jedno schodiště (5–10 kol volání
nástrojů, jeden až dva obrázky kresby po asi 2 000 tokenech):

| Model | Cena za milion tokenů (vstup / výstup) | Jedno zadání schodiště |
|---|---|---|
| Claude Opus 5.5 (výchozí) | 4 / 20 USD | asi 0,2–0,5 USD |
| Claude Sonnet 5.5 (levnější) | 2 / 10 USD | asi 0,1–0,25 USD |

Popisy nástrojů a dosavadní rozhovor se v dalších kolech čtou z **mezipaměti** (asi desetina ceny). Strop
**Nejvýš kol na dotaz** (výchozí 12) zastaví AI, která by volala nástroje bez konce. Přesné vyúčtování je
v Claude Console (Usage).

## Bezpečnost a soukromí

- Klíč zůstává jen v tomto prohlížeči a posílá se jen na `api.anthropic.com`. Do projektu, exportu, adresy
  ani do záchranného souboru se nikdy nedostane; **Obnovit rozhraní** ho nesmaže, jen tlačítko Smazat klíč.
- AI dostane jen to, co si přečte nástroji (okolí schodiště, typy, kresbu výřezu), ne celý soubor. Data
  z API Anthropic podle obchodních podmínek netrénuje.
- Program funguje celý i bez AI a bez internetu; schodiště z AI je běžné schodiště v projektu.

## Časté potíže

- **„Neplatný klíč“** – klíč je překlepnutý nebo zneplatněný; vlož nový.
- **„Překročený limit“ / „chybí kredit“** – moc požadavků za minutu, nebo došel kredit (Console › Billing).
- **„Chyba sítě“** – bez internetu AI nejde; projekt se nezměnil.
- **AI došel počet kol** – zkontroluj náhled; napiš „pokračuj“, nebo zvyš strop v Nastavení AI.
- **„Dávku nejde zapsat“** – mezitím jsi projekt změnil tak, že příkaz AI už nesedí; Zahodit a zadat znovu.
- **„Projekt se během návrhu změnil“** – zapsalo se nad současný stav; výsledek zkontroluj (Zpět vrátí celou
  dávku).
- **Přerušit** zastaví AI hned; co stihla, je v náhledu a projekt se nezměnil.
