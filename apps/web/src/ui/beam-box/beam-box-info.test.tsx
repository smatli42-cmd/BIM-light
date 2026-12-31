// Panel kaslíku na trám: hodnota podle trámu × ručně zadaná, odsazení jedním číslem i po stranách, obložení, čela.
import { sequentialIds, solvedBox, createEmptyProject } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { SelectedBeamBoxesInfo } = await import('./BeamBoxInfo.tsx');
const N = 'navrh-rovny-podhled / panel kaslíku';

function open() {
  const s = new Session(createEmptyProject(sequentialIds(), 'Zkouška'));
  const storeyId = must(Object.keys(s.model.storeys)[0]);
  const run = (name: string, p: Record<string, unknown>) => {
    const r = s.run(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return must(r.created[0]);
  };
  const points = [
    { x: 0, y: 0 },
    { x: 6000, y: 0 },
    { x: 6000, y: 4000 },
    { x: 0, y: 4000 },
  ];
  run('ceiling.create', { storeyId, points, clearHeight: 2600 });
  const typeId = run('beamType.create', { name: 'T', width: 150, height: 200 });
  const at = (y: number) => ({ x: 3000, y, z: 2500 });
  const beamId = run('beam.create', {
    storeyId,
    role: 'beam',
    typeId,
    vAlign: 'bottom',
    start: at(0),
    end: at(4000),
  });
  const id = run('beamBox.create', { beamIds: [beamId] });
  s.selection.only('beamBoxIds', [id]);
  const root = new El('div');
  const show = () => act(() => render(<SelectedBeamBoxesInfo s={s} />, root as never));
  const read = (n: El): string => n.data + n.childNodes.map(read).join('');
  show();
  const change = (testid: string, value: string, ...events: string[]) => {
    const el = byId(root, testid);
    el.value = value;
    events.forEach((e) => act(() => fire(el, e)));
    show();
  };
  return {
    s,
    ids: () => ids(root),
    value: (t: string) => byId(root, t).value || byId(root, t).defaultValue,
    text: () => read(root),
    click: (t: string) => (act(() => fire(byId(root, t), 'click')), show()),
    set: (t: string, v: string) => change(t, v, 'input', 'blur'),
    pick: (t: string, v: string) => change(t, v, 'change'),
    box: () => must(solvedBox(s.model, id)),
  };
}

describe(N, () => {
  it(`${N}: šířka podle trámu, přepsaná se označí a jde vrátit`, () => {
    const p = open();
    expect(p.box().width).toBe(195);
    expect(p.text()).toContain('podle trámu');
    p.set('beambox-width', '300');
    expect(p.box().width).toBe(300);
    expect(p.text()).toContain('zadáno ručně');
    p.click('beambox-width-auto');
    expect(p.box().width).toBe(195);
  });

  it(`${N}: odsazení jedním číslem pro všechny strany, nebo každá zvlášť`, () => {
    const p = open();
    p.set('beambox-gap', '20');
    expect(p.box().box.gaps).toEqual({ left: 20, right: 20, bottom: 20 });
    p.click('beambox-gap-split');
    p.set('beambox-gap-right', '40');
    expect(p.box().box.gaps).toEqual({ left: 20, right: 40, bottom: 20 });
    expect(p.ids()).toContain('beambox-gap-left');
  });

  it(`${N}: desky, parozábrana, čelo a konec; každá změna je jeden krok Zpět`, () => {
    const p = open();
    p.set('beambox-boards', '2');
    expect(p.box().layers.map((l) => l.thickness)).toEqual([12.5, 12.5]);
    p.pick('beambox-vapour', 'yes');
    expect(p.box().layers.map((l) => l.kind)).toEqual(['board', 'board', 'vapour']);
    p.pick('beambox-face-right', 'no');
    expect(p.box().spans[0]?.right.face).toBe(false);
    p.set('beambox-end', '500');
    expect(p.box().spans.at(-1)?.s1).toBe(3500);
    p.s.undo();
    expect(p.box().spans.at(-1)?.s1).toBe(4000);
  });
});
