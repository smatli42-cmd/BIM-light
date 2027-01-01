// Nástroje v okně řezu a pohledu (revize 61-3; pravidla-interakce: přesun a kopie 1–5, trám a kóty v řezu).
import { layerLines, lineRun, lineZ } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { driveSection, sampleSession, sectionNamed } from '../../testing/section-driver.ts';
import { room } from './scene.ts';

const M = 'pravidla-interakce / přesun a kopie v řezu';
const K = 'pravidla-interakce / kóty v řezu';

describe(M, () => {
  it(`${M}: M – základní bod, cíl; vektor leží v rovině řezu a nástroj skončí`, () => {
    const { s, d, right } = room();
    d.click(5850, 500);
    d.key('m');
    expect(s.tool.id).toBe('move');
    d.click(7000, 1000, { alt: true });
    d.click(7400, 1300, { alt: true });
    expect(d.runs).toMatchObject([
      { name: 'selection.move', params: { wallIds: [right], vector: { x: 0, y: 400, z: 300 } } },
    ]);
    expect(s.tool.id).toBe('select');
  });

  it(`${M}: Shift drží vodorovně, číslo a Enter dá přesnou vzdálenost, Tab úhel`, () => {
    const { d } = room();
    d.click(5850, 500);
    d.key('k');
    d.click(7000, 1000, { alt: true });
    d.move(7300, 1040, { shift: true });
    d.type('600');
    d.key('Enter');
    expect(d.runs.splice(0)).toMatchObject([
      { name: 'selection.copy', params: { vector: { x: 0, y: 600, z: 0 } } },
    ]);
    d.move(7300, 1040);
    d.type('250');
    d.key('Tab');
    d.type('90');
    d.key('Enter');
    expect(d.runs.splice(0)).toMatchObject([
      { name: 'selection.copy', params: { vector: { x: 0, y: 0, z: 250 } } },
    ]);
  });

  it(`${M}: kopie zůstane zapnutá, Esc po kopii ukončí příkaz; bez kopie zruší jen základní bod`, () => {
    const { s, d } = room();
    d.click(5850, 500);
    d.key('k');
    d.click(7000, 1000, { alt: true });
    d.key('Escape');
    expect(s.tool.id).toBe('copy');
    d.click(7000, 1000, { alt: true });
    d.click(7000, 1500, { alt: true });
    d.click(7000, 2000, { alt: true });
    expect(d.runs.splice(0).map((r) => (r.params['vector'] as { z: number }).z)).toEqual([500, 1000]);
    expect(s.tool.id).toBe('copy');
    d.key('Escape');
    expect(s.tool.id).toBe('select');
  });

  it(`${M}: Další kopie od poslední – vektor se dál počítá od základního bodu`, () => {
    const { s, d } = room();
    s.options.copyFrom = 'last';
    d.click(5850, 500);
    d.key('k');
    d.click(7000, 1000, { alt: true });
    d.click(7000, 1500, { alt: true });
    d.move(7000, 1700);
    d.type('300');
    d.key('Enter');
    expect(d.runs.map((r) => (r.params['vector'] as { z: number }).z)).toEqual([500, 800]);
  });

  it(`${M}: P – pole má počet a druh z panelu a po vložení skončí`, () => {
    const { s, d } = room();
    s.options.arrayCount = 4;
    d.click(5850, 500);
    d.key('p');
    d.click(7000, 1000, { alt: true });
    d.click(7000, 1500, { alt: true });
    expect(d.runs).toMatchObject([
      { name: 'selection.copyArray', params: { count: 3, vector: { z: 500 }, mode: s.options.arrayMode } },
    ]);
    expect(s.tool.id).toBe('select');
  });

  it(`${M}: pravé tlačítko ruší základní bod a pak nástroj`, () => {
    const { s, d } = room();
    d.click(5850, 500);
    d.key('m');
    d.click(7000, 1000, { alt: true });
    d.click(7100, 1000, { button: 2 });
    expect(s.tool.id).toBe('move');
    d.click(7100, 1000, { button: 2 });
    expect(s.tool.id).toBe('select');
  });

  it(`${M}: základní bod se přichytí k rohu stropu (značka hlásí roh)`, () => {
    const { d } = room();
    d.click(5850, 500);
    d.key('m');
    d.move(6290, 3010);
    expect(d.snap()).toMatch(/^roh/);
    d.press();
    d.release();
    d.move(6290, 2750);
    expect(d.snap()).toMatch(/^roh/);
    d.press();
    d.release();
    expect(d.runs).toMatchObject([{ params: { vector: { x: 0, y: 0, z: -250 } } }]);
  });
});

describe(K, () => {
  it(`${K}: Výšková kóta – jeden klik na hranu ji vloží, klik do prázdna dá hlášku a nástroj zůstane`, () => {
    const { s, d } = room();
    s.setTool('levelDim');
    d.click(4500, 3060);
    expect(d.runs.splice(0)).toMatchObject([
      { name: 'levelDim.create', params: { ref: { kind: 'edge', edge: 'top' } } },
    ]);
    d.click(1000, 1500);
    expect(d.names()).toEqual([]);
    expect(s.toasts.at(-1)?.kind).toBe('bad');
    expect(s.tool.id).toBe('levelDim');
    d.key('Escape');
    expect(s.tool.id).toBe('select');
  });

  it(`${K}: Kóta – řetěz úrovní, klik do volna ho usadí jedním příkazem; Esc vrací cíle a pak nástroj`, () => {
    const { s, d } = room();
    s.setTool('dimension');
    d.click(5850, 0);
    d.click(5850, 2740);
    d.click(4500, 3000);
    d.click(7000, 1500);
    const [made] = d.runs.splice(0);
    expect(made?.name).toBe('sectionDim.create');
    expect(made?.params['chain']).toHaveLength(1);
    expect(made?.params['offset']).toBeCloseTo(7000, 3);
    d.click(5850, 0);
    d.key('Escape');
    expect(s.tool.id).toBe('dimension');
    d.key('Escape');
    expect(s.tool.id).toBe('select');
  });

  it('zpetna-vazba 2026-12-31: Kóta v řezu – od prvního cíle jde živá kóta, nad dalším skutečná míra, jiný směr je označený', () => {
    const { s, d } = room();
    s.setTool('dimension');
    const o = () => d.overlay();
    const numbers = () => (o().prims ?? []).flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    d.click(5850, 0);
    d.move(7000, 1500);
    expect(numbers().map((t) => t.replace(/\D/g, ''))).toEqual(['1500']);
    expect(o()).toMatchObject({ strong: [{}], picks: [{ y: 0 }] });
    d.move(5850, 2736);
    expect(numbers().map((t) => t.replace(/\D/g, ''))).toEqual(['2740']);
    d.move(5700, 1000);
    expect(o().barred).toHaveLength(1);
    expect(d.runs).toEqual([]);
    d.key('Escape');
    expect(o()).toMatchObject({ strong: [], picks: [] });
  });

  /** Řez střechou s vrstvami a bod na horním a spodním líci její levé roviny v místě `u`. */
  const roofCut = () => {
    const s = sampleSession('strechy');
    const cut = (x: { kind: string; piece?: unknown }) => x.kind === 'section' && !x.piece;
    const sec = Object.values(s.model.sections).find(cut)!;
    const lines = layerLines(s.model, sec).filter((l) => lineRun(l) === 'sloped');
    const own = lines.filter((l) => l.elementId === lines[0]!.elementId && l.a.y < l.b.y);
    const last = Math.max(...own.map((l) => l.boundary));
    const u = own[0]!.a.x + 1500;
    const z = (boundary: number, at = u) =>
      lineZ(
        own.find((l) => l.boundary === boundary)!,
        at,
      );
    return { s, d: driveSection(s, sec.id), u, z, last };
  };
  const V = 'koty v řezu 2027-01-01 / 4';

  it(`${V}: Kóta na oba líce šikmé střechy měří kolmo, Tab přepne na svisle a vodorovně, panel drží volbu`, () => {
    const { s, d, u, z, last } = roofCut();
    s.setTool('dimension');
    const made = () => d.runs.splice(0).map((r) => r.params['orientation']);
    const faces = () => {
      d.click(u, z(0));
      d.click(u, z(last));
    };
    faces();
    d.click(u + 900, z(0) + 1500);
    expect(made()).toEqual(['aligned']);
    faces();
    d.key('Tab');
    d.click(u - 2500, z(0) + 200);
    expect(made()).toEqual(['vertical']);
    expect(s.options.slopeDimDir).toBe('vertical');
    faces();
    d.key('Tab');
    d.click(u, z(0) + 2500);
    expect(made()).toEqual(['horizontal']);
  });

  it('koty v řezu 2027-01-01 / 5: Kóta od podlaží ke spodnímu líci střechy je svislá v kliknutém místě', () => {
    const { s, d, u, z, last } = roofCut();
    s.setTool('dimension');
    d.click(u, 0);
    d.click(u, z(last));
    d.click(u + 600, 1200);
    expect(d.runs).toMatchObject([
      { params: { orientation: 'vertical', b: { kind: 'layer', spot: { x: u } } } },
    ]);
  });

  it('koty v řezu 2027-01-01 / 7: vrstva střechy z dálky ustoupí líci, výšková kóta na hranici vrstev jde dál', () => {
    const { s, d, u, z, last } = roofCut();
    s.setTool('levelDim');
    d.click(u, z(3));
    expect(d.runs.splice(0)).toMatchObject([{ name: 'levelDim.create', params: { ref: { kind: 'layer' } } }]);
    s.setTool('dimension');
    d.click(u, 0);
    d.click(u, z(1));
    d.click(u + 600, 1200);
    expect([0, last]).toContain((d.runs[0]?.params['b'] as { boundary: number }).boundary);
  });

  it('zkouška novinek 2027-01-02: klik na omítku stěny vždy chytne její hranici, nebo líc, i o zlomek pixelu vedle', () => {
    const s = sampleSession('koty-rez');
    const sec = Object.values(s.model.sections).find((x) => x.kind === 'section')!;
    const d = driveSection(s, sec.id);
    const thin = layerLines(s.model, sec).find(
      (l) => lineRun(l) === 'vertical' && l.inset > 1 && l.inset < 30,
    )!;
    const face = [-1, 1].map((k) => thin.a.x + k * thin.inset);
    s.setTool('dimension');
    // Přiblížení dá hranici 5 až 12 px od líce.
    for (let px = 5; px <= 12; px += 0.5) {
      d.v.s = px / thin.inset;
      for (const off of [-0.9, 0, 0.9]) {
        d.click(thin.a.x + off / d.v.s, (thin.a.y + thin.b.y) / 2);
        const at = d.overlay().picks?.[0];
        expect([thin.a.x, ...face], `${px} px, vedle o ${off}`).toContain(at && 'x' in at ? at.x : at);
        d.key('Escape');
      }
    }
  });

  it('standard-rucni-kresleni 2.12: Kóta v řezu – Enter usadí řetěz u kurzoru, s jedním cílem nic', () => {
    const { s, d } = room();
    s.setTool('dimension');
    d.click(5850, 0);
    d.key('Enter');
    expect(d.runs).toEqual([]);
    d.click(5850, 2740);
    d.move(7000, 1500);
    d.key('Enter');
    expect(d.runs).toMatchObject([{ name: 'sectionDim.create' }]);
    expect(d.runs[0]?.params['offset']).toBeCloseTo(7000, 3);
  });

  it(`${K}: Popis skladby – uchycení, dva body, Enter; Esc ubírá body, klik vedle dá hlášku`, () => {
    const { s, d, slab } = room();
    s.setTool('compositionTag');
    d.click(1000, 1500);
    expect(s.toasts.at(-1)?.kind).toBe('bad');
    d.click(4000, 2870);
    d.click(4000, 3500);
    d.click(4600, 3500);
    d.key('Escape');
    d.click(4500, 3500);
    d.key('Enter');
    expect(d.runs).toMatchObject([{ name: 'compositionTag.create', params: { elementId: slab } }]);
    expect(d.runs[0]?.params['points']).toHaveLength(2);
    d.click(4000, 2870);
    d.click(4000, 3500, {});
    d.click(4600, 3500, { button: 2 });
    expect(d.runs).toHaveLength(2);
    d.key('Escape');
    expect(s.tool.id).toBe('select');
  });
});

describe('základ 22 / 2D kresba v řezu', () => {
  it('základ 22 / čára v řezu: dva kliky, vlastník je řez; číslo a Enter; Esc zruší začátek', () => {
    const { s, d, sec } = room();
    s.setTool('draftLine');
    d.click(500, 1000, { alt: true });
    d.click(1500, 1000, { alt: true });
    expect(d.runs.splice(0)).toMatchObject([
      { name: 'draft.create', params: { sectionId: sec.id, shape: { kind: 'line' } } },
    ]);
    d.click(500, 1500, { alt: true });
    d.move(900, 1500, { alt: true });
    d.type('750');
    d.key('Enter');
    const [r] = d.runs.splice(0);
    const shape = r?.params['shape'] as { a: { x: number }; b: { x: number } };
    expect(shape.b.x - shape.a.x).toBeCloseTo(750, 3);
    d.click(500, 1800, { alt: true });
    d.key('Escape');
    expect(s.tool.id).toBe('draftLine');
    // Bez rozdělaného kroku vrátí Esc Výběr (standard 2.12).
    d.key('Escape');
    expect(s.tool.id).toBe('select');
  });

  it('základ 22 / řetězová čára v řezu: Enter i dvojklik dokončí', () => {
    const { s, d } = room();
    s.setTool('draftPolyline');
    d.click(500, 1000, { alt: true });
    d.click(1000, 1000, { alt: true });
    d.click(1000, 1500, { alt: true });
    d.key('Enter');
    expect(d.names()).toEqual(['draft.create']);
    d.click(300, 1000, { alt: true });
    d.click(700, 1000, { alt: true });
    d.dbl(700, 1600);
    expect(d.names()).toEqual(['draft.create']);
  });

  it('základ 22 / úprava 2D kresby v řezu (Posunout): klik vybere čáru, Enter, dva body', () => {
    const { s, d } = room();
    s.setTool('draftLine');
    d.click(500, 1000, { alt: true });
    d.click(1500, 1000, { alt: true });
    d.names();
    s.setTool('draftMove');
    d.click(800, 1000);
    d.key('Enter');
    d.click(500, 1000, { alt: true });
    d.click(500, 1400, { alt: true });
    expect(d.names().length).toBeGreaterThan(0);
  });
});

describe('S4a / trám v řezu', () => {
  const roof = () => {
    const s = sampleSession('tram-v-rezu');
    return { s, d: driveSection(s, sectionNamed(s.model, 'Řez A').id) };
  };

  it('S4a / trám v řezu: dva kliky, pokračuje od konce, Esc přeruší a pak ukončí nástroj', () => {
    const { s, d } = roof();
    s.setTool('beam');
    d.click(4500, 1500, { alt: true });
    d.click(6500, 1500, { alt: true });
    d.click(6500, 2100, { alt: true });
    const made = d.runs.splice(0);
    expect(made.map((r) => r.name)).toEqual(['beam.inSection', 'beam.inSection']);
    expect(made[1]?.params).toMatchObject({ a: { u: expect.closeTo(6500, 3), z: expect.closeTo(1500, 3) } });
    d.key('Escape');
    expect(s.tool.id).toBe('beam');
    d.key('Escape');
    expect(s.tool.id).toBe('select');
  });

  it('S4a / trám v řezu: délka a úhel číslem, mezerník mění kreslenou čáru', () => {
    const { s, d } = roof();
    s.setTool('beam');
    d.click(4500, 1500, { alt: true });
    d.move(5000, 1500, { alt: true });
    d.type('1200');
    d.key('Tab');
    d.type('30');
    d.key('Enter');
    const p = d.runs.splice(0)[0]?.params as { a: { u: number; z: number }; b: { u: number; z: number } };
    expect(p.b.u - p.a.u).toBeCloseTo(1200 * Math.cos(Math.PI / 6), 3);
    expect(p.b.z - p.a.z).toBeCloseTo(600, 3);
    d.key(' ');
    d.key(' ');
    d.click(5500, 1000, { alt: true });
    expect(d.runs[0]?.params['vAlign']).toBeDefined();
  });

  it('K3 / spojit v řezu: klik na dva trámy zavolá příkaz spojení, Esc první klik zruší', () => {
    const { s, d } = roof();
    s.setTool('join');
    d.click(5000, 4000);
    expect(d.picked().beamIds).toHaveLength(1);
    d.key('Escape');
    expect(s.tool.id).toBe('join');
    d.click(5000, 4000);
    d.click(7000, 4000);
    expect(d.names()[0]).toMatch(/^beam\.(joinCorner|trimToElement)$/);
    // Bez prvního kliku vrátí Esc Výběr (standard 2.12).
    d.key('Escape');
    expect(s.tool.id).toBe('select');
  });
});
