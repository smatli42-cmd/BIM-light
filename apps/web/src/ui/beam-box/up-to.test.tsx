// Panel kaslíku: co dojde k čelu v šikmině – rovný strop, nebo šikmina (přepínač kaslik-sikmina).
import { buildSample, findSample, sequentialIds, solvedBox } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

const flags = vi.hoisted(() => ({ on: true }));
vi.mock('../../flags.ts', async (real) => ({
  ...(await real<typeof import('../../flags.ts')>()),
  flag: () => flags.on,
}));
installDom();
const { SelectedBeamBoxesInfo } = await import('./BeamBoxInfo.tsx');
const N = 'zkouška podkroví 31. 12. / panel: co dojde k čelu';

function open(nth: number) {
  const s = new Session(buildSample(must(findSample('kaslik-sikmina')), sequentialIds()));
  const id = must(Object.keys(s.model.beamBoxes)[nth]);
  s.selection.only('beamBoxIds', [id]);
  const root = new El('div');
  const show = () => act(() => render(<SelectedBeamBoxesInfo s={s} />, root as never));
  show();
  return {
    s,
    fields: () => ids(root).filter((t) => t.startsWith('beambox-upto')),
    pick: (t: string, v: string) => {
      const el = byId(root, t);
      el.value = v;
      act(() => fire(el, 'change'));
      show();
    },
    box: () => must(solvedBox(s.model, id)),
  };
}

describe(N, () => {
  beforeEach(() => void (flags.on = true));

  it('pole je jen u boku, od kterého šikmina stoupá, a přepne strop na šikminu a zpět', () => {
    const p = open(0);
    expect(p.fields()).toEqual(['beambox-upto-left']);
    expect(p.box().spans[0]?.left.join).toBe('flat');
    p.pick('beambox-upto-left', 'slope');
    expect(p.box().box.upTo).toEqual({ left: 'slope' });
    expect(p.box().spans[0]?.left).toMatchObject({ join: 'slope', face: true });
    expect(p.fields()).toEqual(['beambox-upto-left']);
    p.pick('beambox-upto-left', 'ceiling');
    expect(p.box().box.upTo).toBeUndefined();
    p.s.undo();
    expect(p.box().box.upTo).toEqual({ left: 'slope' });
  });

  it('s vypnutým přepínačem pole není', () => {
    flags.on = false;
    expect(open(0).fields()).toEqual([]);
  });
});
