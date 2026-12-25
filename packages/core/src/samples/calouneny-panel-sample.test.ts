// Scéna čalouněného panelu (docs/STAV-nabytek-atyp.md, „Čalouněný panel“): všechna uložení, bez kolizí a chyb.
import { describe, expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { panelClashes } from '../item/panel-clash.ts';
import { buildSample, findSample } from './index.ts';

describe('STAV-nabytek-atyp / panel: ukázka calouneny-panel', () => {
  it('STAV-nabytek-atyp / panel: sedák a opěrák mezi moduly, bok, dvířka, příčka, strop a stěna bez nálezů', () => {
    const m = buildSample(findSample('calouneny-panel')!, sequentialIds());
    const items = Object.values(m.items);
    const kinds = items.map((x) => {
      const k = x.mount;
      if (k?.kind === 'between') return k.pose;
      return k?.kind === 'face' ? ('wall' in k.host ? 'wall' : k.side) : 'free';
    });
    expect(kinds.sort()).toEqual(
      ['back', 'front', 'left', 'left', 'right', 'seat', 'top', 'wall', 'wall', 'wall', 'wall'].sort(),
    );
    expect(checkIntegrity(m)).toEqual([]);
    expect(cabinetClashes(m).map((x) => x.message)).toEqual([]);
    expect(panelClashes(m).map((x) => x.message)).toEqual([]);
  });
});
