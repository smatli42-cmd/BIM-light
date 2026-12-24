# Revize 24. 12. 2026 – schodiště, zábradlí, krov, základy, terén, situace

Navazuje na revizi z 23. 12. Tyto oblasti tehdy čekaly v náhledech, proto se čtou až teď, po sloučení.
Cesty jsou od `packages/core/src/`, není-li uvedeno jinak. Podezření je chyba až tehdy, když ji dokáže test, který padá.

## Nálezy

| Id | Kde | Co bylo špatně | Stav |
|---|---|---|---|
| RS-1 | `footing/attach.ts:18` | „Vrátit pod stěnu“ navázalo odsazený samostatný pas na příčku napojenou do T v jeho středu a otočilo ho o 90°; stejně chybovala kontrola „nemá základ“ | opraveno |
| RS-2 | `terrain/surface-3d.ts` | Svislý řez domem se sklepem kreslil ve 3D uvnitř sklepa zeminu | opraveno |
| RS-3 | `terrain/surface-3d.ts` | Vodorovný řez sklepem zakryl zeminou i vnitřek domu | opraveno |
| RS-4 | `apps/web/src/ui/terrain/wizard-data.ts:143`, `site-plan/update.ts:31` | „Načíst znovu“ u terénu smazalo parcelám druh pozemku, den stažení a místo čísla | opraveno |
| RS-5 | `commands/terrain/all.ts:37` | Výměna druhého podkladu terénu smazala parcely kolem prvního | opraveno |
| RS-6 | `apps/web/src/ui/terrain/open.ts:74` | „Načíst znovu“ obnovilo jen první podklad z ČÚZK | opraveno |
| RS-7 | `roof-frame/trimmers.ts:144` | Pozednice se přerušila jen u prvního vikýře, druhým procházela | opraveno současně v revizi výkresů a stavby (RV-65, RV-66), zde jen test |
| RS-8 | `roof-frame/rafters.ts`, `trimmers.ts` | Krokev procházela horním ze dvou střešních oken nad sebou | opraveno současně v revizi výkresů a stavby (RV-65, RV-66), zde jen test |
| RS-9 | `commands/roof/storey.ts` | Přesun střechy na jiné podlaží „výška zůstane“ nechal vaznice a kleštiny plných vazeb o podlaží jinde | opraveno současně v revizi výkresů a stavby (RV-86), zde jen test |
| RS-10 | `transform/movers-beam.ts` | Posun celého domu zamkl všechny trámy krovu, ten se pak přestal přepočítávat | opraveno |
| RS-11 | `stair/solids-winders.ts`, `stair/plan-winders.ts`, `stair/parts/winder.ts` | Schodiště U se zabíhavými stupni: desky vnitřní schodnice se překrývaly, jejich délka i objem byly skoro dvojnásobné (5,9 místo asi 3,2 m) | opraveno |
| RS-12 | `railing/station.ts`, `railing/stair-side-edges.ts` | Vřetenové schodiště přes jednu otáčku (450°): zábradlí mělo trasu 18,9 místo 7,3 m a sloupky ve špatné výšce | hotovo v náhledu `nahledy/revize-kresba`, čeká na uživatele |
| RS-13 | `railing/depth.ts` | Volná hloubka se měřila jen v lomech trasy; nižší deska u rohů zakryla volno mezi nimi a zábradlí mohlo vyjít nižší, než má být | opraveno |
| RS-14 | `stair/follow.ts` | Posun nebo smazání stropní desky zamkly otvor nad schodištěm, ten pak nešel za schodištěm | opraveno |
| RS-15 | `railing/stair-side.ts` | Rameno s jedinou stupnicí dalo délku a volnou hloubku zábradlí NaN | opraveno jinde (RD-7, revize dat a AI), zde jen test |
| RS-16 | `railing/stair-side.ts` | Výstup v úrovni podlahy: zábradlí mělo jinou výšku podle toho, jestli stopa schodiště vznikla z čáry, nebo ze zón | opraveno |
| RS-17 | `railing/follow.ts` | Přesun schodiště na jiné podlaží nechal zábradlí na původním, v půdorysu zmizelo | opraveno |
| RS-18 | `railing/stair-side-edges.ts` | Zdvojené body v trase: levé a pravé zábradlí téhož ramene mělo jiné zalomení | hotovo v náhledu `nahledy/revize-kresba`, čeká na uživatele |
| RS-19 | `stair/parts/winder.ts` | Zabíhavé a obloukové rameno nemělo poslední podstupnici, ve výpisu dílů jedna chyběla (Rozhodl Code 99) | hotovo v náhledu `nahledy/revize-kresba`, čeká na uživatele |
| RS-20 | `stair/solids-soffit.ts` | Zabíhavá monolitická ramena vlevo a vpravo měla jiný objem betonu | hotovo v náhledu `nahledy/revize-kresba`, čeká na uživatele |
| RS-21 | `stair/plan-mark-handles.ts` | Úchyt čáry zlomu ležel v podlaží nad jinde než nakreslená čára | opraveno |
| RS-22 | `stair/wall.ts` | Konzolové schodiště měřilo mezeru ke stěně od její osy, ne od líce | opraveno |
| RS-23 | `railing/checks.ts` | U zábradlí bez výplně kontrola odečetla spodní mezeru a přehlédla volný prostor pod madlem | opraveno |
| RS-24 | `railing/depth.ts` | Zábradlí uprostřed stropní desky mělo volnou hloubku celého podlaží místo 0 | opraveno |
| RS-25 | `commands/railing/shared.ts` | Neceločíselná hrana desky v příkazu skončila pádem místo hlášky | opraveno |
| RS-26 | `commands/stair/step.ts` | Úprava čáry podstupnice přijala i stupeň, který schodiště nemá | opraveno |
| RS-27 | `schedule/source-stairs.ts` | Výkaz dílů schodiště nechal prázdný materiál, i když ho má typ | opraveno |
| RS-28 | `roof-frame/trimmers.ts` | Po smazání jednoho střešního okna vznikla u druhého s ručně upravenou výměnou ještě jedna na stejném místě | opraveno současně v revizi výkresů a stavby (RV-89), zde jen test |
| RS-29 | `roof-frame/follow.ts` | Přidaný nebo smazaný štít nezměnil konec pozednice, dokud se krov nepřepočítal kvůli něčemu jinému | opraveno |
| RS-30 | `apps/web/src/ui/stair/StairInfo.tsx` | Info box schodiště nabízel výšku otevřeného podlaží, ne podlaží schodiště | opraveno |

Kontrola rozdílu (jednou, 24. 12.) našla čtyři věci v opravách RS-5, RS-6 a RS-29, všechny jsou opravené: „Načíst znovu“
nechá snímek u jeho podkladu a je to jeden krok Zpět, výpadek nezmění nic, `terrain.update` dál nahrazuje parcely celé
a příčka daleko od pozednic krov nepřepočítává.

## Čeká na uživatele

- **RS-12, RS-18, RS-19, RS-20:** opravy jsou hotové i s testy v místní větvi `revize-sz-kresba`, do `main` nešly, protože mění
  kresbu šesti ukázek (`schodiste-vretenove-450`, `-oblouk-rameno`, `-oblouk-skladba`, `-zabihave`, `-zabihave-zony`,
  `-zabradli-okraje`). Návrh: schválit všechny čtyři najednou, nejdůležitější je zábradlí na vřetenovém schodišti.
- **Pas procházející základovou deskou** (`footing/quantities.ts`): s horním lícem „spodek stěny“ se beton v průniku
  počítá u pasu i u desky (příklad 19,2 + 14,6 m³, z toho dvakrát asi 4,4 m³). Návrh: průnik odečíst od desky. **Opraveno.**
- **Výkaz základů** není mezi výchozími výkazy nového projektu (`docs/STAV-zaklady.md`, bod 31). Návrh: přidat ho. **Opraveno.**
- **Posun samotné střechy:** ručně upravený trám krovu zůstane na starém místě. Návrh: posunout ho se střechou. **Opraveno.**

## Neopraveno

Jen zapsáno, chyba není dokázaná testem nebo jde o chybějící funkci:

- `commands/terrain/all.ts`: po smazání nebo výměně terénu zůstanou v pohledech posunutá čísla zaniklých parcel (nejsou vidět).
- `terrain.heightAt` počítá výšku jinak než povrch ve 3D, rozdíl v centimetrech.
- Místo pro dům v terénu se bere ze stěn a desek, základy do něj nepatří.
- `packages/ifc`: neexportuje základy, terén ani umístění v S-JTSK.
- Krov: kleština z protější strany možná projde střešním oknem; vaznice možná vyjde pod novou podlahou.
- Základy: pasy ve variantě a v hlavním modelu se možná navzájem ořezávají; dvě části typu se stejným `id` v příkazu.
- `stair/parts/stringer.ts:75`: pásy rámu podesty se v rozích možná překrývají (malý objem navíc).
- `stair/plan-mark.ts:33`: zlom na posledním stupni u výstupu v úrovni podlahy.
- Stopa zábradlí z čáry možná nebere vlastní výšku jednotlivého stupně (Rozhodl Code 88).

## Prošlé části

- Základy: jádro, příkazy, dotazy, výkaz, řez, 3D, rozhraní, karta v Editoru typů a obrázky pasu, nástroj Pas.
- Terén a situace: jádro, příkazy, dotazy, služba ČÚZK, S-JTSK a natočení, průvodce, info box, okno Situace.
- Krov: jádro, příkazy, dotazy, rozhraní.
- Schodiště a zábradlí: jádro, příkazy, dotazy, výkaz, posuny, IFC, rozhraní, karta v Editoru typů. Četl je pomocník,
  každý jeho nález je ověřený testem.
