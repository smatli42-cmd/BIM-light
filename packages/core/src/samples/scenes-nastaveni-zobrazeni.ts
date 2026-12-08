// Testovací scéna – jednotné nastavení zobrazení (návrh nastavení zobrazení 2026-12-08, etapa NZ1): stejný dům
// jako „Čára nad rovinou řezu“ a k němu úpravy položek kresby a významů čar ve stylech, aby bylo v okně
// Nastavení zobrazení co porovnávat (tečka „upraveno“, skryto, jiné pero). Jen příkazy.
import { ABOVE_CUT_SCENE } from './scenes-cara-nad-rezem.ts';
import type { Sample, SampleContext } from './types.ts';

const styleId = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id;

export const DISPLAY_SETTINGS_SCENE: Sample = {
  key: 'nastaveni-zobrazeni',
  title: 'Nastavení zobrazení – položky kresby a významy čar',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Dům 8 × 6 m s prvky nad rovinou řezu (strop s otvorem, trám, nadsvětlík, pilíř). Ve stylu Studie jsou čáry ' +
    'nad rovinou řezu tenké (pero 2) a obrys stropu nad řezem se nekreslí; ve stylu Projekt má trám osu i ve ' +
    'střední podrobnosti. Zkus: Zobrazení ⋯ › Nastavení zobrazení… – vlevo skupiny, uprostřed styly vedle ' +
    'sebe (tečka = upraveno), vpravo detail s řádkem „proč“. Ve skupině Významy čar změň u Studie pero ' +
    '„Nad rovinou řezu“ – změní se všechny prvky nad řezem najednou; Obnovit výchozí úpravu smaže. Přepni ' +
    'styl Studie / Projekt nahoře a porovnej výkres. Sloupce „Tento pohled“ = místní úprava jen tohoto pohledu.',
  build(c) {
    ABOVE_CUT_SCENE.build(c);
    const [studie, projekt] = [styleId(c, 'Studie'), styleId(c, 'Projekt')];
    if (studie) {
      c.run('display.setLineMeanings', { styleId: studie, meanings: { above: { pen: 2 } } });
      c.run('display.setItems', { styleId: studie, items: { 'slab.above': { visible: false } } });
    }
    if (projekt) c.run('display.setItems', { styleId: projekt, items: { 'beam.axis': { visible: true } } });
  },
};

/** NZ2: celé okno – náhled, podrobnosti, barva položky, místní úprava pohledu („upraveno oproti stylu“). */
export const DISPLAY_WINDOW_SCENE: Sample = {
  key: 'nastaveni-zobrazeni-okno',
  title: 'Nastavení zobrazení – okno s náhledem',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Stejný dům jako „Nastavení zobrazení“. Ve stylu Projekt jsou stěny nad rovinou řezu červeně; tento pohled ' +
    'má místní úpravu (kreslí kování oken) – hlavička sloupce „Tento pohled“ ukáže „upraveno oproti stylu (1)“. ' +
    'Zkus: Zobrazení ⋯ › Nastavení zobrazení… › Stěny – pod tabulkou je náhled ve všech stylech vedle sebe; ' +
    'změň buňku a náhled se hned překreslí. Přepni Sloupce › Podrobnosti (tovární hrubá / střední / jemná) ' +
    'a Jednoduché / Podrobné. Vyber pilíř uprostřed domu: info box › Položky kresby řekne proč, ' +
    '„Upravit ve stylu…“ otevře okno na správném řádku. ⋯ v hlavičce sloupce = Uložit jako nový styl.',
  build(c) {
    DISPLAY_SETTINGS_SCENE.build(c);
    const projekt = styleId(c, 'Projekt');
    if (projekt)
      c.run('display.setItems', { styleId: projekt, items: { 'wall.above': { color: '#c00000' } } });
    c.run('display.setItems', { viewId: c.viewId, items: { 'window.planHardware': { visible: true } } });
  },
};

/**
 * SP1 – styly jako sady (návrh šablon a pohledů 2): k Studii, Projektu a Elektru vlastní styl „Bourací práce“
 * z předlohy Projekt bez nábytku, s výchozí fází bourací práce, v přepínači sad za Projektem. Uživatel si pak sám
 * založí styl „Pro statika“ a smaže ho s náhradou.
 */
export const STYLE_SETS_SCENE: Sample = {
  key: 'styly-vlastni',
  title: 'Styly jako sady – vlastní styl',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Dům 8 × 6 m s vlastním stylem „Bourací práce“ (z předlohy Projekt, bez nábytku, výchozí fáze bourací ' +
    'práce) v přepínači sad hned za Projektem. Zkus: Zobrazení ⋯ › Nastavení zobrazení… – klikni na název ' +
    'stylu „Projekt ▾“ v hlavičce sloupce: předloha podrobnosti, kombinace vrstev (✎ ji upraví v panelu ' +
    'Vrstvy), kombinace přepisů, filtr rekonstrukce, měřítko, šrafy, Kóty do, pořadí a skrytí v přepínači. ' +
    'Dole Nový styl… (předloha nebo kopie) – založ „Pro statika“, skryj v ✎ Nábytek a Elektro, pak ho ' +
    'Smazat… s náhradou Projekt: pohledy přejdou na Projekt.',
  build(c) {
    ABOVE_CUT_SCENE.build(c);
    const [id, comboId] = c.run('style.create', { name: 'Bourací práce', preset: 'project' });
    const d = c.model.display;
    const furniture = Object.values(d.layers).find((l) => l.name === 'Nábytek');
    const phase = Object.values(d.overrideCombinations).find((o) => o.name === 'Fáze – bourací práce');
    if (comboId && furniture)
      c.run('layerCombination.setStates', {
        combinationId: comboId,
        states: { [furniture.id]: { visible: false } },
      });
    c.run('style.setOptions', { styleId: id, order: 2, phaseFilterId: phase?.id ?? null });
  },
};
