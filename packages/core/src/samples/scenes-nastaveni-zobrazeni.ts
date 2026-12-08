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
