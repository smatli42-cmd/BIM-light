// Testovací scéna „pult o dvou výškách“ (mezera z testu pult recepce přes MCP, 2026-12-18; STAV-nabytek-atyp
// Rozhodl Code): vymyšlený pult recepce jako jeden prvek – pracovní deska L se zaobleným rohem (jako a3d),
// nad ní návštěvnická deska podél čela po oblouku (cabinet.addLedge, horní líc 1 100) a ohýbané čelo
// s lamelami zvednuté až pod ni. Vedle kontejner: zásuvka nad dvířky s výsuvnými policemi bez pevné police
// (dělení jen čela + setSpace › pullOuts). Jen příkazy z registru.
import { boardOutlineEdges } from '../cabinet/board-edges.ts';
import { vec } from '../geometry/index.ts';
import { counter } from './scenes-atyp-a3d.ts';
import type { Sample, SampleContext } from './types.ts';

export const PULT_DVE_VYSKY_SCENE: Sample = {
  key: 'pult-2v',
  title: 'Pult recepce o dvou výškách – návštěvnická deska po oblouku',
  kind: 'scena',
  date: '2026-12-18',
  description:
    'Pult recepce P1 (vymyšlené rozměry) jako jeden prvek: pracovní deska ve tvaru L (750) a nad ní ' +
    'návštěvnická deska 300 mm podél čela i po oblouku, horní líc 1 100, přesah 50 přes čelo. Ohýbané čelo ' +
    's lamelami sahá od 140 až pod ni. Zkus: vyber pult › Upravit v editoru – návštěvnická deska je dílec ' +
    'téže skříně (výpis, kóty, řez B). Kontejner K1 vedle: zásuvka nad dvířky se dvěma výsuvnými policemi ' +
    'bez pevné police; výpis kování má závěsy i výsuvy. AI: cabinet.addLedge (follow = hrany pracovní ' +
    'desky), cabinet.splitSpace › frontOnly a cabinet.setSpace › pullOuts.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-400, -600), vec(4200, -600), vec(4200, 2600), vec(-400, 2600)],
      closed: true,
    });
    const { id, top } = counter(c);
    const b = c.model.cabinets[id]?.boards.find((x) => x.id === top);
    const arc = (b ? boardOutlineEdges(b) : []).findIndex((e) => e.bulge > 0);
    const follow = { boardId: top, from: arc - 1, to: arc + 1 };
    c.run('cabinet.addLedge', { cabinetId: id, follow, height: 1100, depth: 300, overhang: 50 });
    const [o1] = c.run('cabinet.addBentBoard', {
      cabinetId: id,
      follow: { ...follow, offset: 25 },
      z: 140,
      height: 935,
      thickness: 18,
      name: 'čelo pultu',
      bend: { kind: 'flexMdf', layers: 2 },
    });
    c.run('cabinet.addSlats', {
      cabinetId: id,
      host: { kind: 'bent', id: o1 },
      template: 'lamela-27x13',
      layout: { kind: 'pitch', value: 40, justify: 'center' },
      backing: { kind: 'felt', thickness: 9 },
      name: 'lamely čela',
    });
    pedestal(c);
  },
};

/** Kontejner vedle pultu: dělení jen čela (bez pevné police) – nahoře zásuvka, dole dvířka a výsuvné police. */
function pedestal(c: SampleContext): void {
  const [k] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(3500, 400),
    ...{ width: 450, height: 725, depth: 560, shelves: 0, doors: 1 },
    mark: 'K1',
    name: 'Kontejner recepce',
  });
  c.run('cabinet.splitSpace', { cabinetId: k, path: [], dir: 'rows', frontOnly: true });
  c.run('cabinet.setSpace', { cabinetId: k, path: [0], front: 'drawers', drawers: 1 });
  c.run('cabinet.setSpace', { cabinetId: k, path: [1], front: 'door', shelves: 0, pullOuts: 2 });
}
