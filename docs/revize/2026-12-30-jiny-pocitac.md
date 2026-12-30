# Program na cizím počítači – zkouška 30. 12. 2026

**Výsledek:** v Edge funguje všechno zkoušené, na zvětšeném notebooku a touchpadu se našlo šest chyb a jsou opravené.
Jedna věc na touchpadu chybí a čeká na rozhodnutí: **posun výkresu bez prostředního tlačítka**.

| Co se zkoušelo | Výsledek |
| --- | --- |
| Edge: spuštění, kreslení, uložení a otevření, složka záloh, PDF, schránka, 3D | 54 testů prošlo |
| Notebook 1366 × 768 a 1536 × 864, Windows 125 a 150 %, prohlížeč 80–150 % | po opravě jsou tlačítka v okně, okna z nabídek Soubor a Nastavení jdou zavřít klávesou Esc |
| Myš a kreslená čára při zvětšení | odchylka do 1 bodu |
| Ostrost v Edge na 110, 125 a 150 % | po opravě se obrazovka shoduje s kresbou bod po bodu |
| Zkratky při zapnutém Caps Lock, Ctrl+Z a Ctrl+Y na QWERTZ | v pořádku |

## Opravené chyby

1. **Spodní nástroje palety zajely pod lištu** na notebooku se zvětšením 125 % a víc. Paleta teď v tak nízkém okně přidá
   sloupce a pak vynechá nadpisy skupin. V běžném okně se nemění.
2. **Nabídky přetékaly z okna:** dlouhé na spodní liště nahoru, nabídka Rozdělit doprava. Teď se vejdou nebo posouvají.
3. **Kresba byla mírně rozmazaná**, podle velikosti okna i na 100 %. Plátno mělo o bod jiný rozměr než místo na obrazovce.
4. **Touchpad ve výkresech a editorech** přibližoval skokem při každém drobném posunu a posun do strany oddaloval.
   Štípnutí v půdorysu skoro nefungovalo. Kolečko myši se nemění.
5. **Číslice psané se Shiftem** (horní řada české klávesnice) srovnaly šikmou stěnu do vodorovné.
6. **Desetinná čárka v anglickém prohlížeči** se v části polí ztratila a z „2,5“ bylo 25. V českém byla v pořádku.

## Návrh k rozhodnutí: posun na touchpadu

Výkres dnes posouvá jen prostřední tlačítko, které touchpad obvykle nemá. Zbývá oddálit a přiblížit jinam. Doporučuji
posun dvěma prsty a přiblížení štípnutím, jako ve Figmě. Prohlížeč ale touchpad od myši spolehlivě nerozliší, proto
by to byla volba v Nastavení, výchozí vypnutá. Ve 3D posouvá pravé tlačítko, tam nic nechybí.

## Meze

- Na 1366 × 768 se 150 % zbývá v okně Nastavení zobrazení na tabulku jen pár řádků. Pomůže zmenšit prohlížeč na 80 %.
- Velikost rozhraní „velké“ a „největší“ se do tak nízkého okna celá nevejde.
- Nezkoušel se Firefox, skutečný druhý počítač ani skutečný touchpad a klávesnice; jejich události posílal skript.
