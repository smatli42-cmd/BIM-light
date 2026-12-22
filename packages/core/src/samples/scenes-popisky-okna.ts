// Testovací scéna typů popisek oken a dveří (docs/navrh-editor-popisek.md, P3): vymyšlený byt 1 : 50 – výchozí
// kolečko oken a šířka / výška v ose dveří, jedno okno a jedny dveře s vlastním typem, posunutá popiska s čarou
// a okno s čárou vypnutou. Označení dveří před lícem styl Projekt nekreslí (v editoru „teď skryté“).
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

function flat(c: SampleContext) {
  const walls = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(9000, 0), vec(9000, 6000), vec(0, 6000)],
    closed: true,
  }) as Id[];
  const inner = c.type('Příčka 125');
  const mid = c.line(vec(4500, 0), vec(4500, 6000), { typeId: inner });
  const cross = c.line(vec(4500, 3200), vec(9000, 3200), { typeId: inner });
  const [south, , north, west] = walls as [Id, Id, Id, Id];
  const put = (wallId: Id, template: string, x: number, y: number) =>
    c.run('window.place', { wallId, template, center: vec(x, y) })[0] as Id;
  return {
    windows: [
      put(north, 'okno-2k', 2250, 6000),
      put(north, 'okno-1k', 6700, 6000),
      put(south, 'okno-2k', 6700, 0),
      put(west, 'okno-1k', 0, 3000),
    ],
    doors: [
      put(south, 'dvere-vchodove', 2250, 0),
      put(mid, 'dvere-1k', 4500, 1600),
      put(cross, 'dvere-1k', 7600, 3200),
    ],
  };
}

export const LABEL_OPENINGS_SCENE: Sample = {
  key: 'popisky-okna',
  title: 'Popisky oken a dveří – typy, jiný typ u jednoho kusu, označení D01',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Byt 9 × 6 m 1 : 50, styl Projekt. Okna mají výchozí typ Kolečko, O02 má vlastní typ Rámeček s rozměrem, ' +
    'O03 je odtažené, u O04 je čára vypnutá. Dveře mají v ose šířku / výšku, D03 vlastní typ s označením ' +
    '(D03, pod ním 800 / 1 970). Zkus: klikni na okno › Upravit typ popisky… › přidej řádek Šířka otvoru × ' +
    'Výška otvoru; vyber Rámeček s rozměrem › Další › Nastavit jako výchozí – změní se všechna okna; ' +
    'v info boxu dveří vyber jiný typ jen u jedněch.',
  build(c) {
    c.run('view.setScale', { viewId: c.viewId, scale: 50 });
    const project = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
    if (project) c.run('view.setStyle', { viewId: c.viewId, styleId: project.id });
    const { windows, doors } = flat(c);
    const [, o2, o3, o4] = windows;
    const make = (params: Record<string, unknown>) => c.run('labelType.create', params)[0] as Id;
    const frame = make({
      ...{ target: 'window', name: 'Rámeček s rozměrem', shape: 'rect' },
      rows: ['{Označení}', '{Šířka otvoru} × {Výška otvoru}'],
    });
    c.run('label.setType', { elementIds: [o2], typeId: frame });
    c.run('opening.setTagOffset', { openingIds: [o3], offset: vec(1100, -500) });
    c.run('label.setLeader', { elementIds: [o4], leader: 'off' });
    const [marked] = c.run('labelType.duplicate', {
      ...{ typeId: 'label-door-size', name: 'Označení a rozměr' },
      elementIds: [doors[2]],
    });
    c.run('labelType.update', { typeId: marked, rows: ['{Označení}', '{Průchod} / {Výška otvoru}'] });
  },
};
