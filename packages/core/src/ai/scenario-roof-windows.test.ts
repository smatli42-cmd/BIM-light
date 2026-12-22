// AI scénář – střešní okna (návrh střešních oken 3.7, E1): jen JSON voláními sedlová střecha s krovem,
// dvě kyvná okna 78/118 do jižní roviny se spodní hranou 1 m mezi krokve (roof.planes → roofWindow.place),
// kontrola výšek a pole (roofWindow.list), větší typ 114/118 → krov přidá výměny, změna výšky, Zpět.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface PlaneRow {
  edge: number;
  normal: { x: number; y: number; z: number };
}
interface RoofWindowRow {
  id: string;
  edge: number;
  sill: number;
  status: string;
  head: number;
  code: string;
  tag: string;
  inRafterBay: boolean;
  frame: { width: number; height: number };
  warnings: string[];
}

const P = 'navrh-stresni-okna 3.7 / AI';

describe(`AI scénář: ${P}`, () => {
  it(`${P} / dvě okna do jižní roviny mezi krokve, větší typ s výměnou, výška spodní hrany`, () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; name: string }[]>('roofType.list').find((t) => t.name.startsWith('Šikmá')),
    ).id;
    const roofId = must(
      c.ai.call<string[]>('roof.create', {
        storeyId: c.storeyId,
        typeId,
        rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
        shape: 'gable',
        slope: 40,
        refOffset: 800,
      })[0],
    );
    c.ai.call('roofFrame.create', { roofId, spacing: 1000 });
    // Jižní rovina = normála míří k −y.
    const planes = c.ai.call<{ planes: PlaneRow[] }>('roof.planes', { roofId }).planes;
    const south = must(planes.find((p) => p.normal.y < -0.1)).edge;
    const tpl = c.ai
      .call<{ key: string; roof?: { code: string } }[]>('windowTemplate.list')
      .find((t) => t.roof?.code === '78/118' && t.key.startsWith('stresni-kyvne'));
    const ids = [3000, 7000].map((x) =>
      must(
        c.ai.call<string[]>('roofWindow.place', {
          roofId,
          point: { x, y: 2000 },
          template: must(tpl).key,
          sill: 1000,
          fitRafters: true,
        })[0],
      ),
    );
    let rows = c.ai.call<RoofWindowRow[]>('roofWindow.list');
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      expect(r.edge).toBe(south);
      expect(r.sill).toBe(1000);
      expect(r.head).toBe(1000 + Math.round(1180 * Math.sin((40 * Math.PI) / 180)));
      expect(r.code).toBe('78/118');
      expect(r.frame).toEqual({ width: 780, height: 1180 });
      expect(r.inRafterBay).toBe(true);
      // Při 40° je horní hrana 1758 mm – AI dostane varování (hranice 1850, návrh 3.5).
      expect(r.warnings).toEqual(['horní hrana 1758 mm je pod 1850 mm']);
    }
    expect(new Set(rows.map((r) => r.tag)).size).toBe(2);
    // Okno v poli: krokve se nepřerušují, nad a pod oknem jsou jen výměny (2 na okno, kvůli ostění).
    const beams = () => c.ai.call<{ role: string }[]>('beam.list', {});
    const count = (role: string) => beams().filter((b) => b.role === role).length;
    expect(count('trimmer')).toBe(4);
    const all = beams().length;
    // Větší okno se do pole nevejde → krov přeruší krokev v otvoru (víc kusů krokví).
    c.ai.call('roofWindow.update', { id: ids[0], template: 'stresni-kyvne-114x118' });
    expect(beams().length).toBeGreaterThan(all);
    // Nízko osazené okno → upozornění.
    c.ai.call('roofWindow.update', { id: ids[1], sill: 700 });
    rows = c.ai.call<RoofWindowRow[]>('roofWindow.list');
    expect(rows.find((r) => r.id === ids[1])?.warnings.join()).toMatch(/850/);
    // Spodní hranu výš, ať je horní nad 1850 mm (1100 + 758 = 1858) → bez varování.
    c.ai.call('roofWindow.update', { id: ids[1], sill: 1100 });
    rows = c.ai.call<RoofWindowRow[]>('roofWindow.list');
    expect(rows.find((r) => r.id === ids[1])).toMatchObject({ sill: 1100, warnings: [] });
    // Hranice kontrol jsou v projektu: nižší horní hrana (1700) → varování u prvního okna zmizí.
    c.ai.call('project.setRoofWindowRules', { headMin: 1700 });
    rows = c.ai.call<RoofWindowRow[]>('roofWindow.list');
    expect(rows.every((r) => r.warnings.length === 0)).toBe(true);

    // maketa-editor-typu / 7: výběr více střešních oken = jeden příkaz (ids); stav a označení jako u oken ve stěně.
    const [a, b] = ids as [string, string];
    c.ai.call('roofWindow.update', { id: a, ids: [b], sill: 1200, status: 'existing' });
    rows = c.ai.call<RoofWindowRow[]>('roofWindow.list');
    expect(rows.map((r) => [r.sill, r.status])).toEqual([
      [1200, 'existing'],
      [1200, 'existing'],
    ]);
    c.ai.call('opening.setTag', { openingId: a, tag: 'O15' });
    expect(c.ai.raw('opening.setTag', { openingId: b, tag: 'o15' }).error?.message).toMatch(/už má/);
    c.ai.call('opening.renumberTags', { kind: 'window', order: 'position' });
    rows = c.ai.call<RoofWindowRow[]>('roofWindow.list');
    expect([a, b].map((id) => rows.find((r) => r.id === id)?.tag)).toEqual(['O01', 'O02']);
    // Prázdné označení = nejmenší volné; vlastní dosavadní číslo je volné, takže zůstane.
    c.ai.call('opening.setTag', { openingId: a, tag: null });
    rows = c.ai.call<RoofWindowRow[]>('roofWindow.list');
    expect(rows.find((r) => r.id === a)?.tag).toBe('O01');

    // Kontrola modelu: třetí okno těsně vedle druhého – mezera menší než krokev (fronta-nalezu-2 DP-19).
    const gaps = () =>
      c.ai
        .call<{ kind: string; wallIds: string[]; message: string }[]>('model.check')
        .filter((i) => i.kind === 'roofWindowGap');
    expect(gaps()).toEqual([]);
    const second = must(c.ai.model().slabOpenings[must(ids[1])]);
    const mid = second.outline.reduce((p, q) => ({ x: p.x + q.x / 4, y: p.y + q.y / 4 }), { x: 0, y: 0 });
    const [third] = c.ai.call<string[]>('roofWindow.place', {
      ...{ roofId, point: { x: mid.x + 830 + 40, y: mid.y }, template: 'stresni-kyvne-78x118', sill: 1100 },
    });
    expect(gaps()[0]?.wallIds).toEqual([ids[1], third]);
    expect(gaps()[0]?.message).toMatch(/jen 40 mm/);
  });

  it(`STAV-okna-dvere RC 48 / AI: typ střešního okna do stěny nejde – chyba řekne roofWindow.place`, () => {
    const c = start();
    const walls = room(c);
    const roofTypeId = must(c.ai.call<{ id: string }[]>('roofType.list')[0]).id;
    const roofId = must(
      c.ai.call<string[]>('roof.create', {
        storeyId: c.storeyId,
        typeId: roofTypeId,
        rect: { a: { x: 0, y: 0 }, b: { x: 6000, y: 4000 } },
        shape: 'gable',
        slope: 40,
      })[0],
    );
    const [, typeId] = c.ai.call<string[]>('roofWindow.place', {
      roofId,
      point: { x: 3000, y: 1000 },
      template: 'stresni-kyvne-78x118',
    });
    expect(() =>
      c.ai.call('window.place', { wallId: walls[1], typeId, center: { x: 3000, y: 4000 } }),
    ).toThrow(/roofWindow\.place/);
  });
});
