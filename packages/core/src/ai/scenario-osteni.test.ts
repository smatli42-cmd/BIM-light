// AI scénář O1 (návrh nastavení zobrazení, ostění): „vnitřní omítku nech končit u rámu, zvenku zatepli ostění
// 40 mm, u tohoto okna nic nezalamuj a v tomhle pohledu zateplení v ostění neukazuj“ – jen příkazy a dotazy.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const N = 'navrh-nastaveni-zobrazeni / O1';

interface Reveal {
  exterior: string;
  interior: string;
  insulationOverlap: number;
  insulationOverlapTop: number;
  insulationReveal: number;
  insulationRevealTop: number;
  layers: { kind: string; side: string; area: number }[];
}

describe(`AI scénář: ${N} – ostění`, () => {
  it(`${N}: vrstva, typ okna, jedno okno a styl pohledu; plochy zůstanou ve výkazu`, () => {
    const c = start();
    const info = c.ai.call<{ wallTypes: { id: string; name: string }[] }>('project.info');
    const typeId = must(info.wallTypes.find((t) => t.name === 'Obvodová zateplená 465')).id;
    const points = [
      { x: 0, y: 0 },
      { x: 6000, y: 0 },
    ];
    const [wallId] = c.ai.call<string[]>('wall.chain', { storeyId: c.storeyId, typeId, points });
    const put = (x: number) =>
      must(c.ai.call<string[]>('window.place', { wallId, template: 'okno-1k', center: { x, y: 0 } })[0]);
    const [a, b] = [put(1500), put(4500)];
    c.ai.call('opening.flipFill', { openingIds: [a, b], side: true });
    const reveal = (openingId: string) => c.ai.call<Reveal>('opening.reveal', { openingId });
    const kinds = (openingId: string) => [...new Set(reveal(openingId).layers.map((l) => l.kind))].sort();
    expect(kinds(a)).toEqual(['finish', 'insulation']);

    // 1) Typ okna: tloušťka zateplení v ostění platí pro oba kusy.
    const typeOfWindow = must(c.ai.model().openings[a]?.fill).typeId;
    c.ai.call('windowType.update', { typeId: typeOfWindow, insulationReveal: 40 });
    expect([reveal(a).insulationReveal, reveal(b).insulationReveal]).toEqual([40, 40]);
    // Nahoře přes rám nic, jen u prvního okna 20; „null“ přepis zruší a typ se vrátí na „jako na stranách“.
    const tops = (id: string) => [reveal(id).insulationOverlapTop, reveal(id).insulationRevealTop];
    expect(tops(a)).toEqual([30, 40]);
    c.ai.call('windowType.update', {
      typeId: typeOfWindow,
      insulationOverlapTop: 0,
      insulationRevealTop: 0,
    });
    c.ai.call('opening.setReveal', { openingIds: [a], overlapTop: 20, insulationTop: 50 });
    expect([tops(a), tops(b)]).toEqual([
      [20, 50],
      [0, 0],
    ]);
    c.ai.call('opening.setReveal', { openingIds: [a], overlapTop: null, insulationTop: null });
    expect(tops(a)).toEqual([0, 0]);
    c.ai.call('windowType.update', {
      typeId: typeOfWindow,
      insulationOverlapTop: null,
      insulationRevealTop: null,
    });
    expect(tops(b)).toEqual([30, 40]);
    // 2) Jeden kus: nic se nezalamuje; druhý zůstane podle stěny a „type“ přepis zruší.
    c.ai.call('opening.setReveal', { openingIds: [a], exterior: 'none', interior: 'none' });
    expect(reveal(a).layers).toEqual([]);
    expect(kinds(b)).toEqual(['finish', 'insulation']);
    c.ai.call('opening.setReveal', { openingIds: [a], exterior: 'type', interior: 'type' });
    expect(kinds(a)).toEqual(['finish', 'insulation']);
    // 3) Typ stěny: vnitřní omítka se do ostění nezalomí, zpátky „auto“.
    c.ai.call('wallType.updateLayer', { typeId, layerIndex: 0, reveal: 'stop' });
    expect(kinds(a)).toEqual(['insulation']);
    c.ai.call('wallType.updateLayer', { typeId, layerIndex: 0, reveal: 'auto' });
    // 4) Styl pohledu: skryté zateplení v ostění kresbu změní, plochy ne.
    const before = reveal(a);
    c.ai.call('display.setItems', {
      viewId: c.viewId,
      items: { 'window.revealInsulation': { visible: false } },
    });
    const g = c.ai.call<{ items: { key: string; visible: boolean }[] }>('element.graphics', {
      elementId: a,
      viewId: c.viewId,
    });
    expect(g.items.find((i) => i.key === 'window.revealInsulation')?.visible).toBe(false);
    expect(reveal(a)).toEqual(before);
  });
});
