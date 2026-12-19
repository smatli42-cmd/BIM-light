// Scéna KOV (docs/STAV-p2b.md, pokyn uživatele 2026-12-19): kuchyňská linka se třemi vlastními madly ze
// šablon – oblý třmen svisle na dvířkách, plochý profil vodorovně na zásuvkách a válcový knopek.
import { vec } from '../geometry/index.ts';
import { FLAT_PROFILE, ROUND_KNOB, ROUND_STIRRUP } from '../item-template/example-handles.ts';
import type { Sample } from './types.ts';

export const CUSTOM_HANDLES_SCENE: Sample = {
  key: 'vlastni-madla',
  title: 'Vlastní madla (KOV) – třmen, profil a knopek ze šablon na kuchyňské lince',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Tři spodní skříňky s madly z vlastních šablon: vlevo oblý třmen (rozteč 128, průměr 12, odstup 35) ' +
    'svisle na dvířkách, uprostřed plochý profil vodorovně na zásuvkách, vpravo válcový knopek. Zkus: ve ' +
    '3D zkontroluj tvar madel; v panelu skříně (Vzhled čel › Úchytka) přepni dlaždici na jiné vlastní madlo ' +
    'nebo změň polohu (nahoře / uprostřed / dole, odsazení); změň rozteč třmenu u typu – změní se všude. ' +
    'Výpis kování ukáže madla po typech. Přes AI: „Udělej oblé madlo, rozteč 128, a dej ho na dvířka“.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(3000, 0), vec(3000, 2400), vec(0, 2400)],
      closed: true,
    });
    const cab = (x: number, width: number) =>
      c.run('cabinet.create', {
        storeyId: c.storeyId,
        point: vec(x, 150),
        width,
        height: 720,
        depth: 560,
      })[0]!;
    const [a, b, k] = [cab(300, 600), cab(900, 800), cab(1700, 450)];
    const tpl = (definition: object) => c.run('itemTemplate.create', { definition })[0]!;
    const [stirrup, profile, knob] = [tpl(ROUND_STIRRUP), tpl(FLAT_PROFILE), tpl(ROUND_KNOB)];
    c.run('cabinet.setSpace', { cabinetId: a, path: [], front: 'door', handle: { template: stirrup } });
    c.run('cabinet.setSpace', {
      cabinetId: b,
      path: [],
      front: 'drawers',
      drawers: 3,
      handle: { template: profile },
    });
    c.run('cabinet.setSpace', { cabinetId: k, path: [], front: 'door', handle: { template: knob } });
    c.run('cabinet.setHandle', { cabinetId: a, path: [], place: 'top', edge: 60 });
  },
};
