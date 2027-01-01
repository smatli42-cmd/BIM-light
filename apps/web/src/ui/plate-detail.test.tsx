// Panel zdi pod pozednicí (docs/navrh-podkrovi-detaily.md 1 „Nastavení je u zdi a jde změnit u více zdí najednou“).
import { buildSample, findSample, sequentialIds, type Wall } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../testing/tiny-dom.ts';

installDom();
const { PlateDetailFields } = await import('./PlateDetailFields.tsx');

describe('navrh-podkrovi-detaily 1 / panel: nastavení u zdi, i u více zdí najednou', () => {
  const s = new Session(buildSample(must(findSample('zed-pozednice')), sequentialIds()));
  // První čtyři zdi jsou zateplený domek: dvě okapové (jedna ke sklonu) a dva štíty.
  const wallIds = Object.values(s.model.elements).flatMap((e) => (e.category === 'wall' ? [e.id] : []));
  const house = wallIds.slice(0, 4);
  const walls = () => house.map((id) => s.model.elements[id] as Wall);
  const root = new El('div');
  const show = (w: Wall[]) => act(() => render(<PlateDetailFields s={s} walls={w} />, root as never));
  const pick = (t: string, v: string) => {
    const el = byId(root, t);
    el.value = v;
    act(() => fire(el, 'change'));
    show(walls());
  };

  it('štít pole nemá; různé hodnoty se ukážou a volba platí pro všechny zdi s pozednicí jedním krokem', () => {
    const plain = walls().filter((w) => w.path.start.x === w.path.end.x);
    const gable = walls().filter((w) => w.path.start.y === w.path.end.y);
    show(gable);
    const onGable = ids(root).length;
    show(plain);
    expect([onGable, ids(root).length].sort()).toEqual([0, 4]);
    show(walls());
    expect(byId(root, 'wall-plate-core').value).toBe('');
    pick('wall-plate-core', 'flat');
    expect(walls().some((w) => w.plateDetail)).toBe(false);
    pick('wall-plate-fill', 'empty');
    expect(walls().filter((w) => w.plateDetail?.fill === false)).toHaveLength(2);
    pick('wall-plate-core', 'slope');
    expect(ids(root)).not.toContain('wall-plate-outer');
    s.undo();
    s.undo();
    s.undo();
    expect(walls().filter((w) => w.plateDetail)).toHaveLength(1);
  });
});
