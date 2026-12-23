---
id: calouneni
nazev: Čalounění desky – sedáky, opěráky, čela postelí
oddil: Prvky stavby
poradi: 43
---
Čalounění se **nasadí na plochu desky** nábytku: sedák lavice, opěrák, čelo postele, čalouněná dvířka nebo stěnový panel.
Přizpůsobí se desce a drží si svou tloušťku. Vyzkoušej ve scéně [Čalounění](ukazka:calouneni).

## Jak na to

1. Dvojklik na nábytek otevře editor; klikni na desku.
2. V panelu **Přidat kování / doplněk ▾ › Čalounění**. Vodorovná deska ho dostane nahoru, deska po čele dopředu.
3. Klikni na čalounění a vyber **vzor z obrázků**: hladké, hladké s lemem, svislé nebo vodorovné kanály, prošité
   čtverce, kosočtverce s knoflíky. Za nimi jsou vlastní vzory projektu.

V panelu dál nastavíš:

- **Strana desky** a **Tloušťka pěny**,
- **Odsazení od hran** – při pohledu na plochu zvenku,
- **Pole** – počet vedle sebe a nad sebou a spáru mezi nimi (dlouhý sedák z více kusů),
- **Potah, Pěna** a **Podklad** – materiál,
- **Míry vzoru** – šířka kanálu, rozteč knoflíků, hloubka prošití, zaoblení, podklad.

U vlastního tvaru se materiály jmenují podle skupin v jeho šabloně.

Rozteč je cílová: program ji upraví tak, aby na kraji nezbyl úzký proužek. Každá volba je jeden krok Zpět.

## Kresba a výpis

V pohledu jsou švy a knoflíky, v řezu podklad, pěna a potah; ve stylu Studie jen obrys. Výpis má pro čalouníka vzor,
počet knoflíků a polí, tloušťku pěny a plochu potahu v m². Plocha je **čistá, bez přídavku na prošití a záložky** –
ten závisí na látce a na čalouníkovi. U vlastního tvaru se plocha potahu i objem pěny (m³) počítají ze skutečného tvaru.

**Kontrola** ohlásí, když čalounění narazí do sousedního dílce nebo dvířek a když je na čalouněné ploše úchytka.

## Společný sedák sestavy

[Čalouněný sedák a opěrák](napoveda:sestavy) přes víc skříněk má stejné obrázky vzorů: vyber díl a v **Rozměrech** klikni
na vzor. **Hladká pěna** je výchozí.

## Vlastní tvar, který vzory neumí

Čalouněním může být **kterýkoli tvar z editoru šablon**, i z víc dílů. Třeba opěrák s oblým okrajem a křídly (v ukázce
křeslo U1):

1. **Knihovna › Nábytek › Vlastní šablony › + Nová šablona** založí prázdný předmět.
2. **Předmět › Slouží jako › Čalounění desky.** Šířka a výška se převezmou od desky, hloubka je tloušťka pěny. V sekci
   **Míry** jí dej výchozí hodnotu, třeba 80. Co se nemá přizpůsobit, nastav na **pevná**.
3. **Přidat díl › Vytažený obrys** vyplní celou desku. **Kreslit obrys…** otevře Editor 2D: zaobli horní rohy a dej Hotovo.
4. Přidej **Zaoblený kvádr** jako křídlo: od zadní hrany `hloubka`, šířka `hloubka`, výška třeba `0.55 * výška`,
   a **Zrcadlit do šířky**.
5. V editoru nábytku je tvar mezi obrázky vzorů u čalounění desky.

Přechod, rotaci, trubku a skořepinu zatím vymodeluje jen AI; nasadí se stejně. Díl ze dřeva, kovu nebo skla je rám –
do pěny ani potahu se nepočítá.

## Vlastní vzor

V [Editoru vlastních šablon](napoveda:editor-sablon) přidej díl **Měkký povrch**: zvolíš prošití, rozteč, hloubku,
zaoblení a vrstvy (podklad, potah, knoflíky, lem). Pak v sekci **Předmět › Slouží jako** vyber **Čalounění desky**
a míry, které se převezmou od plochy. Osy: šířka po ploše vodorovně, výška po ploše svisle, hloubka od desky ven;
zadní strana předmětu dosedne na desku. Měkký povrch jde použít i v samostatném předmětu, třeba v křesle.

## Pro AI

`cabinet.addFitting` a `cabinet.updateFitting` s druhem `upholstery`, u sestavy `assembly.addSharedPart`
a `assembly.updateSharedPart`; vzory vypíše dotaz `cabinet.partTemplates`.

## Související

[Nábytek na míru](napoveda:nabytek) · [Nábytková sestava](napoveda:sestavy) · [Editor šablon](napoveda:editor-sablon)
