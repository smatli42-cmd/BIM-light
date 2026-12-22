// Testovací scéna popisek stěn (docs/navrh-editor-popisek.md, P4): vymyšlený byt 1 : 50 se značkou u každé stěny –
// výchozí kroužek S1, S2, jedna stěna s vlastním typem (značka a tloušťka), jedna s názvem a výškou bez kroužku;
// vedle skříň s popiskou a volný text pro větev Popisky › Popisky nábytku.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

function walls(c: SampleContext) {
  const outer = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(9000, 0), vec(9000, 6000), vec(0, 6000)],
    closed: true,
  }) as Id[];
  const inner = c.type('Příčka 125');
  const mid = c.line(vec(4500, 0), vec(4500, 6000), { typeId: inner });
  const cross = c.line(vec(4500, 3200), vec(9000, 3200), { typeId: inner });
  c.run('wallTag.create', { wallIds: [...outer, mid, cross], viewId: c.viewId });
  return { outer, mid, cross };
}

export const LABEL_WALLS_SCENE: Sample = {
  key: 'popisky-steny',
  title: 'Popisky stěn – značka typu z editoru, jiný typ u jedné stěny',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Byt 9 × 6 m 1 : 50. Stěny mají výchozí typ Značka typu (kroužek S1, S2), horní stěna vlastní typ Značka ' +
    'a tloušťka (S1, pod ním 300), příčka mezi pokoji typ Název a výška bez kroužku. Zkus: klikni na stěnu › ' +
    'Popis › Upravit typ popisky… › přidej řádek Tloušťka – změní se všechny kroužky; vyber Značka a tloušťka › ' +
    'Další › Nastavit jako výchozí; ve vrstvách vypni Anotace › Popisky › Popisky nábytku – popiska skříně ' +
    'zmizí, text „Ložnice“ zůstane.',
  build(c) {
    c.run('view.setScale', { viewId: c.viewId, scale: 50 });
    const { outer, cross } = walls(c);
    const make = (params: Record<string, unknown>) =>
      c.run('labelType.create', { target: 'wall', ...params })[0] as Id;
    const size = make({ name: 'Značka a tloušťka', rows: ['{Značka}', '{Tloušťka}'] });
    c.run('label.setType', { elementIds: [outer[2]], typeId: size });
    const text = make({ name: 'Název a výška', shape: 'none', rows: ['{Název}', 'v. {Výška} m'] });
    c.run('label.setType', { elementIds: [cross], typeId: text });
    const cabinet = c.run('cabinet.create', {
      ...{ storeyId: c.storeyId, point: vec(1600, 5100), width: 1200, height: 2100, depth: 600, doors: 2 },
    })[0];
    c.run('label.add', { elementIds: [cabinet] });
    c.run('draft.create', {
      storeyId: c.storeyId,
      shape: { kind: 'text', at: vec(1800, 3000), text: 'Ložnice', height: 2.5 },
    });
  },
};
