// AI scénář: seznam Vršek stěny (připomínka uživatele 2026-11-29) – stejné volby jako info box a panel
// nástroje Stěna (dotaz wall.topChoices), volba podlaží podle názvu, Ke střeše po odpojení, nová stěna
// s vrškem ke střeše (wall.chain attachTop).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Choice {
  kind: string;
  label: string;
  storeys?: number;
  roofId?: string | null;
}
interface TopRow {
  wallId: string;
  attachedRoofId: string | null;
}

describe('AI scénář: vršek stěny – názvy podlaží, K desce, Ke střeše', () => {
  it('připomínka 2026-11-29 / vršek stěny: volby, volba 2.NP, znovu Ke střeše, nová stěna ke střeše', () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const typeId = must(c.ai.call<{ id: string }[]>('roofType.list')[0]).id;
    c.ai.call('roof.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: { x: -500, y: -500 }, b: { x: 6500, y: 4500 } },
      shape: 'gable',
      refOffset: 3000,
    });
    const [w] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } },
    });
    const choices = () => c.ai.call<Choice[]>('wall.topChoices', { wallIds: [w] });
    expect(choices().map((x) => x.label)).toEqual([
      'Nepřipojeno (pevná výška)',
      '2.NP',
      'Nad 2.NP (horní úroveň)',
      'Ke střeše',
    ]);
    const s2 = must(choices().find((x) => x.label === '2.NP'));
    c.ai.call('wall.setHeight', {
      wallIds: [w],
      height: { baseOffset: 0, top: { kind: 'storey', storeys: s2.storeys, offset: 0 } },
    });
    c.ai.call('wall.attachRoof', { wallIds: [w] });
    c.ai.call('wall.detachRoof', { wallIds: [w] });
    const roof = must(choices().find((x) => x.kind === 'roof'));
    c.ai.call('wall.attachRoof', { wallIds: [w], roofId: roof.roofId });
    const top = (id: string) => must(c.ai.call<TopRow[]>('wall.roofTop', { wallIds: [id] })[0]);
    expect(top(must(w)).attachedRoofId).toBe(roof.roofId);
    // Nová stěna (panel nástroje Stěna): K desce i Ke střeše; řetěz s attachTop roof se připojí sám.
    const fresh = c.ai.call<Choice[]>('wall.topChoices', { storeyId: c.storeyId });
    expect(fresh.slice(-2).map((x) => x.label)).toEqual(['K desce', 'Ke střeše']);
    const ids = c.ai.call<string[]>('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      points: [
        { x: 0, y: 4000 },
        { x: 6000, y: 4000 },
      ],
      attachTop: 'roof',
    });
    const [out] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 10000, y: 0 }, end: { x: 20000, y: 0 } },
      attachTop: 'roof',
    });
    expect([...ids, must(out)].map((id) => top(id).attachedRoofId)).toEqual([roof.roofId, null]);
  });
});
