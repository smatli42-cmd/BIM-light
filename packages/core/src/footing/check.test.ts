// Kontroly základů (docs/navrh-zaklady.md 3.12, příklad 8 akceptačního listu): jen upozorňují, oprava jedním příkazem.
import { describe, expect, it } from 'vitest';
import type { CheckIssue } from '../check/walls.ts';
import { aiClient } from '../testing/ai-client.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { foundation } from './foundation.ts';

const N = 'navrh-zaklady Z1/8';

interface Listed {
  footings: { id: string; wallId: string | null; wallPlace: string; concrete: number; locks: string[] }[];
  total: { concrete: number; formwork: number };
}

function house(key = 'zaklady') {
  const ai = aiClient(buildSample(findSample(key) as Sample, sequentialIds()));
  const issues = () => ai.call<CheckIssue[]>('model.check').filter((i) => i.kind.startsWith('footing'));
  const list = () => ai.call<Listed>('foundation.list');
  const strip = (place: string) => list().footings.find((f) => f.wallPlace === place)!;
  const fix = (i: CheckIssue | undefined) => ai.call(i!.fix!.command, { ...i!.fix!.params });
  return { ai, issues, list, strip, fix };
}

describe(`${N}: nosná stěna bez základu`, () => {
  it(`${N}: založený dům je bez varování, dům bez základů se nehlídá`, () => {
    expect(house().issues()).toEqual([]);
    expect(house('zaklady-dum').issues()).toEqual([]);
  });

  it(`${N}: smazaný pas pod střední stěnou → varování s opravou Založit pas Z1, beton je zase 14,78 m³`, () => {
    const h = house();
    const wallId = h.strip('střední').wallId;
    h.ai.call('footing.delete', { footingIds: [h.strip('střední').id] });
    const [issue, ...rest] = h.issues();
    expect(rest).toEqual([]);
    expect(issue).toMatchObject({
      kind: 'footingMissing',
      wallIds: [wallId],
      message: 'Nosná stěna „střední 330“ nemá základ.',
      fix: { label: 'Založit pas Z1' },
    });
    expect(h.ai.call<{ walls: unknown[] }>('foundation.unsupported').walls).toMatchObject([{ wallId }]);
    h.fix(issue);
    expect(h.issues()).toEqual([]);
    expect(h.list().total).toEqual({ concrete: 14.78, formwork: 24.78 });
  });

  it(`${N}: oprava založí pas se spárou ostatních pasů, ne s výchozí`, () => {
    const h = house();
    h.ai.call('footing.update', { footingIds: h.list().footings.map((f) => f.id), bottom: -1550 });
    h.ai.call('footing.delete', { footingIds: [h.strip('střední').id] });
    h.fix(h.issues()[0]);
    expect(h.strip('střední')).toMatchObject({ bottom: -1550 });
  });
});

describe(`${N}: návrh základu podle většiny`, () => {
  it(`${N}: jeden hlubší pas spáru nové stěny nezmění, rozhoduje většina pasů`, () => {
    const h = house();
    const all = h.list().footings;
    const usual = foundation(h.ai.model()).find((s) => s.footing.id === h.strip('severní').id)!.range.bottom;
    // První pas v seznamu je hlubší: návrh se nesmí řídit jím, ale ostatními.
    h.ai.call('footing.update', { footingIds: [all[0]!.id], bottom: -1800 });
    const gone = h.list().footings.find((f) => f.id !== all[0]!.id && f.wallId)!;
    h.ai.call('footing.delete', { footingIds: [gone.id] });
    const { walls } = h.ai.call<{ walls: { wallId: string; suggest: { bottom: number } }[] }>(
      'foundation.unsupported',
    );
    expect(walls).toMatchObject([{ wallId: gone.wallId, suggest: { bottom: usual } }]);
  });
});

describe('navrh-zaklady 3.12: mělká spára a pas mimo stěnu', () => {
  it('navrh-zaklady 3.12: spára 700 pod terénem se hlásí u obvodu, uvnitř domu stačí 500', () => {
    const h = house();
    const ids = [h.strip('severní').id, h.strip('střední').id];
    h.ai.call('footing.update', { footingIds: ids, bottom: -1000 });
    expect(h.issues()).toMatchObject([
      {
        kind: 'footingShallow',
        wallIds: [ids[0]],
        message: 'Severní pas Z1: spára je 700 mm pod terénem, zadáno je nejméně 800.',
      },
    ]);
    expect(h.issues()[0]?.fix).toBeUndefined();
    h.ai.call('project.setFoundationRules', { depthOuter: 700 });
    expect(h.issues()).toEqual([]);
    h.ai.call('project.setFoundationRules', { depthInner: 800 });
    expect(h.issues()).toMatchObject([{ wallIds: [ids[1]] }]);
  });

  it('navrh-zaklady 3.12: pas odsunutý o 180 → Vrátit pod stěnu zruší jen odsazení', () => {
    const h = house();
    const id = h.strip('východní').id;
    h.ai.call('footing.update', { footingIds: [id], offset: 180, bottom: -1400 });
    const [issue] = h.issues();
    expect(issue).toMatchObject({
      kind: 'footingOffset',
      message: 'Východní pas Z1 neleží pod stěnou: osa je 180 mm vedle.',
      fix: { label: 'Vrátit pod stěnu' },
    });
    h.fix(issue);
    expect(h.issues()).toEqual([]);
    expect(h.strip('východní').locks).toEqual(['bottom']);
  });

  it('navrh-zaklady 3.12: malý přesah hlásí skutečnou míru; mez jde změnit', () => {
    const h = house();
    h.ai.call('footing.update', { footingIds: [h.strip('jižní').id], offset: 80 });
    expect(h.issues()[0]?.message).toBe(
      'Jižní pas Z1 přesahuje nosnou vrstvu stěny jen o 70 mm, zadáno je nejméně 100.',
    );
    h.ai.call('project.setFoundationRules', { overhang: 50 });
    expect(h.issues()).toEqual([]);
  });

  it('navrh-zaklady 3.12: samostatný pas pod stěnou se nehlásí, odsunutý jde vrátit pod stěnu', () => {
    const h = house();
    const { id } = h.strip('východní');
    h.ai.call('footing.update', { footingIds: [id], followWall: false });
    expect(h.issues()).toEqual([]);
    h.ai.call('selection.move', { footingIds: [id], vector: { x: 180, y: 0 } });
    const own = h.issues();
    expect(own.map((i) => i.kind)).toEqual(['footingOffset']);
    h.fix(own[0]);
    expect(h.issues()).toEqual([]);
    expect(h.strip('východní').id).toBe(id);
  });
});

describe('fronta-nalezu-2 VO2612-1: základ bez výšky pod tlustou deskou', () => {
  const V = 'fronta-nalezu-2 VO2612-1';
  /** Vrstva navíc na všech deskách domu: skladba roste dolů a stáhne s sebou horní líc základů. */
  function thicken(h: ReturnType<typeof house>, thickness: number) {
    const m = h.ai.model();
    const materialId = Object.keys(m.materials)[0];
    for (const typeId of new Set(
      Object.values(m.elements).flatMap((e) => (e.category === 'slab' ? [e.typeId] : [])),
    ))
      // Jedna vrstva jde zadat nejvýš 10 000 mm (návrhy 12-30 / A18).
      for (let half = 0; half < 2; half++)
        h.ai.call('slabType.addLayer', {
          typeId,
          layer: { materialId, thickness: thickness / 2, function: 'finish' },
        });
  }

  it(`${V}: pás bez výšky se hlásí s důvodem a radou, jiné hlášení o něm ani o stěně nad ním není`, () => {
    const h = house();
    const ids = h.list().footings.map((f) => f.id);
    expect(h.issues()).toEqual([]);
    thicken(h, 12000);
    const issues = h.issues();
    expect(issues.map((i) => [i.kind, i.wallIds])).toEqual(ids.map((id) => ['footingFlat', [id]]));
    expect(issues[0]?.message).toMatch(
      /^.+ pas Z1 nemá výšku: .*pod deskou je 12\d{3} mm pod podlahou, základová spára jen 1300 mm\. .*Prohlub spáru, nebo ztenči skladbu desky\.$/,
    );
  });

  it(`${V}: patka bez výšky se hlásí také, patka s kladnou výškou ne`, () => {
    const h = house();
    const { storeyId } = foundation(h.ai.model())[0]!.footing;
    const pad = (x: number, bottom: number) => {
      const [id = ''] = h.ai.call<string[]>('footing.create', { storeyId, at: { x, y: 2000 } });
      h.ai.call('footing.update', { footingIds: [id], bottom });
      return id;
    };
    const [shallow, deep] = [pad(2000, -1100), pad(3500, -20000)];
    thicken(h, 12000);
    const flat = h
      .issues()
      .filter((i) => i.kind === 'footingFlat' && [shallow, deep].includes(i.wallIds[0]!));
    expect(flat.map((i) => i.wallIds)).toEqual([[shallow]]);
    expect(flat[0]?.message).toMatch(/^Patka .+ nemá výšku: .+ Prohlub spáru, nebo ztenči skladbu desky\.$/);
  });
});
