// Hlídače J5 z kontroly rozdílu (navrh-jednotny-predmet J5, docs/STAV-predmet.md): úchytka s typem i ve vnořených
// přihrádkách, v nezávislých čelech a ve skříních ze šablon; přepnutí na lištu / tlačný otvírač zahodí polohu.
import { describe, expect, it } from 'vitest';
import { errors } from '../clipboard/testing.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { CABINET_TEMPLATES } from './templates.ts';
import { handleTypeIds } from './handle-type.ts';
import type { Cabinet, CabinetSpace, SpaceNode } from './types.ts';

const P = 'navrh-jednotny-predmet J5';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1200,
    height: 800,
    depth: 560,
  });
  const cid = id as string;
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols', count: 2 });
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [1], dir: 'rows', count: 2 });
  for (const path of [[0], [1, 0], [1, 1]])
    f.run('cabinet.setSpace', { cabinetId: cid, path, front: 'door' });
  return { f, id: cid, c: () => f.model.cabinets[cid] as Cabinet };
}

function spaceAt(c: Cabinet, path: number[]): CabinetSpace {
  let n: SpaceNode | undefined = c.spaces;
  for (const i of path) n = n?.kind === 'split' ? n.children[i] : n;
  return n as CabinetSpace;
}

describe(`${P}: hlídače úchytek s typem`, () => {
  it(`${P} / 2: přepnutí madla na lištu nebo tlačný otvírač zahodí natočení a polohu (jako dřív)`, () => {
    const { f, id, c } = cab();
    const bar = { template: 'handleBar', params: { length: 160 } };
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], handle: bar });
    f.run('cabinet.setHandle', { cabinetId: id, path: [0], orient: 'horizontal', place: 'top' });
    expect(spaceAt(c(), [0]).handle).toMatchObject({ orient: 'horizontal', place: 'top' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], handle: { template: 'handleEdge' } });
    expect(spaceAt(c(), [0]).handle).not.toHaveProperty('orient');
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], handle: { template: 'push' } });
    expect(spaceAt(c(), [0]).handle).toEqual({});
  });

  it(`${P} / 3: rozteč madla 16–3000 mm jako v dosavadním příkazu`, () => {
    const { f, id } = cab();
    for (const length of [16, 3000])
      f.run('cabinet.setSpace', {
        cabinetId: id,
        path: [0],
        handle: { template: 'handleBar', params: { length } },
      });
    expect(Object.values(f.model.itemTypes).map((t) => t.name)).toContain('Madlo rozteč 3000 mm');
  });

  it(`${P} / 7: vnořená přihrádka i nezávislé čelo drží typ před smazáním; chybějící typ hlásí celistvost`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [1, 1], handle: { template: 'handleKnob' } });
    const knob = spaceAt(c(), [1, 1]).handle?.typeId as Id;
    const del = f.editor.execute('itemType.delete', { typeId: knob });
    expect(del.ok || del.error.message).toContain('úchytka čel');
    const { [knob]: _gone, ...rest } = f.model.itemTypes;
    expect(errors({ ...f.model, itemTypes: rest }).join(' ')).toContain(knob);
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    f.run('cabinet.setSpace', { cabinetId: id, path: [1, 1], handle: { template: 'push' } });
    f.run('cabinet.setFront', { cabinetId: id, path: [0], handle: { template: 'handleEdge' } });
    const edge = Object.values(f.model.itemTypes).find((t) => t.name.startsWith('Úchytková lišta'))!;
    expect(handleTypeIds(c().fronts!)).toContain(edge.id);
    const delEdge = f.editor.execute('itemType.delete', { typeId: edge.id });
    expect(delEdge.ok || delEdge.error.message).toContain('úchytka čel');
  });

  it(`${P} / 1: skříň z každé šablony nemá zástupný typ úchytky a projde celistvostí`, () => {
    for (const t of CABINET_TEMPLATES) {
      const { f, id, c } = cab();
      f.run('cabinet.fromTemplate', { cabinetId: id, template: t.key });
      expect(JSON.stringify(c())).not.toContain('"typeId":"@');
      expect(errors(f.model)).toEqual([]);
    }
  });
});
