// Panel zdi › Vlastnosti › Věnec (docs/navrh-podkrovi-detaily.md 5).
import { buildSample, findSample, sequentialIds, type Wall } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../testing/tiny-dom.ts';

installDom();
const { RingBeamFields } = await import('./infobox/RingBeamFields.tsx');

describe('navrh-podkrovi-detaily 5 / panel: věnec u zdi, i u více zdí najednou', () => {
  const s = new Session(buildSample(must(findSample('venec')), sequentialIds()));
  const wallIds = Object.values(s.model.elements).flatMap((e) => (e.category === 'wall' ? [e.id] : []));
  const walls = (n: number) => wallIds.slice(0, n).map((id) => s.model.elements[id] as Wall);
  const root = new El('div');
  const show = (w: Wall[]) => act(() => render(<RingBeamFields s={s} walls={w} />, root as never));

  it('zaškrtnutý věnec má výšku, materiál a spočítanou polohu; zrušení pole schová', () => {
    show(walls(1));
    expect(ids(root)).toEqual(
      expect.arrayContaining(['ring-on', 'ring-height', 'ring-material', 'ring-result']),
    );
    show(walls(4));
    expect(ids(root)).not.toContain('ring-result');
    const tick = byId(root, 'ring-on');
    (tick as unknown as { checked: boolean }).checked = false;
    act(() => fire(tick, 'change'));
    expect(walls(4).some((w) => w.ringBeam)).toBe(false);
    show(walls(4));
    expect(ids(root)).not.toContain('ring-height');
  });
});
