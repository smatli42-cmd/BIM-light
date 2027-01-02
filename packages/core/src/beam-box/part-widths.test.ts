// Ruční šířka zvlášť pro každou část kaslíku (docs/STAV-kaslik.md, Dvě ruční šířky; akceptační body 1–7). Míry jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { polygonsArea, planePolygon } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { meshVolume } from '../mesh/check.ts';
import { beamBoxListQuery } from '../queries/beam-boxes.ts';
import { ceilingQuantitiesQuery } from '../queries/ceiling-quantities.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { packSelection } from '../clipboard/pack.ts';
import { effectiveFrame } from '../section/frame.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { boxSizes, putBar, solvedIn, steelBar, steppedBox, WOOD } from '../testing/stepped-box.ts';
import { boxBodies } from './bodies.ts';
import { boxIssues } from './check.ts';
import { boxOutlines } from './outline.ts';
import { boxCut } from './section.ts';
import { boxMeasure } from './quantities.ts';
import { solvedBoxes } from './solve.ts';

const DOC = 'STAV-kaslik / dvě ruční šířky';
const mid = () => steppedBox([WOOD, steelBar(-1, 1500, 3000), steelBar(1, 1500, 3000)]);
type Scene = ReturnType<typeof mid>;

const set = (f: Fixture, id: Id, beamIds: readonly (Id | undefined)[], width: number | 'auto') =>
  f.run('beamBox.update', { beamBoxIds: [id], partWidths: [{ beamIds, width }] });
/** Kaslík s ocelí uprostřed: u trámu 256, u oceli 437. */
function both(): Scene {
  const s = mid();
  set(s.f, s.id, [s.beamIds[0]], 256);
  set(s.f, s.id, s.beamIds, 437);
  return s;
}
const widths = (f: Fixture, id: Id) => boxSizes(f, id).map(([w]) => w);
const fine = (f: Fixture) => expect(checkIntegrity(f.model, { errorsOnly: true })).toEqual([]);

describe(`${DOC} 1: ocel uprostřed, tři úseky a dvě šířky`, () => {
  it('oba konce 256, střed 437 v půdorysu, řezu, tělesech i výkazu', () => {
    const { f, id } = both();
    expect(boxSizes(f, id)).toEqual([
      [256, 1500],
      [437, 1545],
      [256, 2000],
    ]);
    const s = solvedIn(f, id);
    expect(s.widths).toEqual([256, 437]);
    const plan = polygonsArea(boxOutlines(s).flatMap(planePolygon));
    expect(plan).toBeCloseTo(256 * 3500 + 437 * 1545, 0);
    for (const [y, width] of [
      [1500, 256],
      [3200, 437],
      [5000, 256],
    ] as const) {
      const [sec = ''] = f.run('section.create', { start: vec(-1000, y), end: vec(9000, y) });
      const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[sec] as never);
      const xs = boxCut(f.model, s, frame, null).flatMap((p) =>
        p.shapes.flatMap((q) => q.outer.map((v) => v.x)),
      );
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(width, 1);
    }
    const t = 12.5;
    const h = 162;
    // Vnitřek užší části sahá skrz příčná čela, o koncová čela je kratší.
    const area = (d: number) => (256 - 2 * d) * 3500 + (437 - 2 * d) * (1545 - 2 * d);
    const volume = boxBodies(f.model, s).reduce((a, x) => a + meshVolume(x.mesh), 0);
    const want = area(0) * h - area(t) * (h - t) + (area(0) - area(t)) * t;
    expect(volume / want).toBeCloseTo(1, 6);
    const rows = ceilingQuantitiesQuery.run(f.model, {}) as { kind: string; text: string }[];
    expect(rows.filter((r) => r.kind === 'box').map((r) => r.text)).toEqual([
      'Kaslík na trám, šířka 256 / 437',
    ]);
    const faces = (2 * 5045 + 2 * 256 + 2 * (437 - 256)) * h;
    expect(boxMeasure(s).area).toBeCloseTo(plan + faces, 0);
  });

  it('dvě části s názvem podle toho, co v nich je, a s trámy pro příkaz', () => {
    const { f, id, beamIds } = mid();
    const [row] = beamBoxListQuery.run(f.model, { beamBoxId: id });
    expect(row?.parts).toMatchObject([
      { name: 'u trámu', beamIds: [beamIds[0]], width: 205, widthFrom: 'trám', length: 3500 },
      { name: 'u 3 trámů', width: 365, widthFrom: 'trám', length: 1545 },
    ]);
    expect(new Set(row?.parts[1]?.beamIds)).toEqual(new Set(beamIds));
  });

  it('ocelový profil po straně dá části jméno „u oceli“', () => {
    const s = steppedBox([WOOD]);
    const [typeId = ''] = s.f.run('beamType.create', {
      ...{ name: 'U', width: 80, height: 200, profile: { kind: 'u', tw: 8, tf: 11 } },
    });
    const at = { storeyId: s.f.storeyId, role: 'beam', typeId, vAlign: 'bottom' };
    const [u = ''] = s.f.run('beam.create', {
      ...{ ...at, start: { x: 4120, y: 3000, z: 2460.5 }, end: { x: 4120, y: 6000, z: 2460.5 } },
    });
    s.f.run('beamBox.setHost', { beamBoxId: s.id, beamIds: [...s.beamIds, u] });
    const [row] = beamBoxListQuery.run(s.f.model, {});
    expect(row?.parts.map((p) => p.name)).toEqual(['u trámu', 'u oceli']);
  });
});

describe(`${DOC} 2: jen jedna část`, () => {
  it('druhá zůstane podle trámu a „podle trámu“ jde vrátit u každé zvlášť', () => {
    const { f, id, beamIds } = mid();
    set(f, id, [beamIds[0]], 256);
    expect(widths(f, id)).toEqual([256, 365, 256]);
    set(f, id, beamIds, 437);
    set(f, id, [beamIds[0]], 'auto');
    expect(widths(f, id)).toEqual([205, 437, 205]);
    set(f, id, beamIds, 'auto');
    expect(widths(f, id)).toEqual([205, 365, 205]);
    expect(f.model.beamBoxes[id]).not.toHaveProperty('partWidths');
  });

  it('nezadaná část se po změně trámu počítá dál', () => {
    const { f, id, beamIds } = mid();
    set(f, id, beamIds, 437);
    f.run('beamBox.update', { beamBoxIds: [id], gap: 20 });
    expect(widths(f, id)).toEqual([225, 437, 225]);
  });
});

describe(`${DOC} 3: posun trámu a změna délky oceli`, () => {
  it('šířky zůstanou a místo změny jde s ocelí', () => {
    const { f, id, beamIds } = both();
    f.run('selection.move', { beamIds, vector: { x: 300, y: 0, z: 0 } });
    expect(widths(f, id)).toEqual([256, 437, 256]);
    f.run('selection.move', { beamIds: beamIds.slice(1), vector: { x: 0, y: 500, z: 0 } });
    expect(boxSizes(f, id)).toEqual([
      [256, 2000],
      [437, 1545],
      [256, 1500],
    ]);
  });

  it('ocel vlevo o kousek delší než vpravo není další část', () => {
    const { f, id, beamIds } = both();
    f.run('selection.move', { beamIds: beamIds.slice(1, 2), vector: { x: 0, y: -40, z: 0 } });
    expect(boxSizes(f, id)).toEqual([
      [256, 1460],
      [437, 1585],
      [256, 2000],
    ]);
  });
});

describe(`${DOC} 4: zadanou hodnotu program neupravuje`, () => {
  it('rozdíl pod 20 mm i zúžení kratší než 300 mm zůstanou podle zadání', () => {
    const s = mid();
    set(s.f, s.id, [s.beamIds[0]], 355);
    expect(widths(s.f, s.id)).toEqual([355, 365, 355]);
    const short = both();
    short.f.run('selection.move', { beamIds: short.beamIds.slice(1), vector: { x: 0, y: -1300, z: 0 } });
    expect(boxSizes(short.f, short.id)).toEqual([
      [256, 200],
      [437, 1545],
      [256, 3300],
    ]);
  });

  it('ocel ze dvou kusů s krátkou mezerou je jedna část; po rozšíření mezery mají hodnotu oba kusy', () => {
    const { f, id, beamIds } = steppedBox([WOOD, steelBar(1, 1000, 2000), steelBar(1, 2200, 3200)]);
    const [row] = beamBoxListQuery.run(f.model, {});
    expect(row?.parts).toHaveLength(2);
    set(f, id, row?.parts[1]?.beamIds ?? [], 437);
    expect(widths(f, id)).toEqual([205, 437, 205]);
    f.run('selection.move', { beamIds: beamIds.slice(2), vector: { x: 0, y: 800, z: 0 } });
    expect(widths(f, id)).toEqual([205, 437, 205, 437, 205]);
  });

  it('menší šířka, než trám potřebuje, zůstane a kontrola ji ohlásí; u jedné šířky stejně', () => {
    const { f, id, beamIds } = mid();
    set(f, id, [beamIds[0]], 150);
    expect(widths(f, id)).toEqual([150, 365, 150]);
    expect(boxIssues(f.model, solvedIn(f, id))).toEqual([
      // Polovina trámu 80 + deska 12,5 − polovina kaslíku 75.
      { kind: 'narrow', message: 'Kaslík je u trámu užší, než trám potřebuje: trám prorazí čelo o 18 mm' },
    ]);
    f.run('beamBox.update', { beamBoxIds: [id], width: 150 });
    expect(boxIssues(f.model, solvedIn(f, id)).map((i) => i.message)).toEqual([
      'Kaslík je užší, než trám potřebuje: trám prorazí čelo o 98 mm',
    ]);
    f.run('beamBox.update', { beamBoxIds: [id], width: 'auto' });
    expect(boxIssues(f.model, solvedIn(f, id))).toEqual([]);
  });
});

describe(`${DOC} / kontrola rozdílu 2. 1. 2027: krátký konec u trámu`, () => {
  /** Ocel od 200 mm: začátek „u trámu“ je kratší než 300 mm, konec má 2 000 mm. */
  const short = (...sides: (1 | -1)[]) => {
    const s = steppedBox([WOOD, ...sides.map((k) => steelBar(k, 1500, 3000))]);
    set(s.f, s.id, [s.beamIds[0]], 256);
    s.f.run('selection.move', { beamIds: s.beamIds.slice(1), vector: { x: 0, y: -1300, z: 0 } });
    return s;
  };
  const edges = (s: { f: Fixture; id: Id }) =>
    solvedIn(s.f, s.id).spans.map((p) => [Math.round(p.left.x), Math.round(p.right.x)]);

  it('ocel jen z jedné strany: krátký i dlouhý konec jsou souměrné k trámu', () => {
    const s = short(1);
    expect(edges(s)[0]).toEqual([-128, 128]);
    expect(edges(s).at(-1)).toEqual([-128, 128]);
    const [row] = beamBoxListQuery.run(s.f.model, {});
    expect(row?.parts.map((p) => p.autoWidth)).toEqual([205, 285]);
  });

  it('smazaná ocel a přidaný trám: krátký konec si hodnotu nechá, i když jiný úsek u trámu není', () => {
    // Ručně zadané 256 u trámu, ocel pak sahá od 200 mm až za konec trámu.
    const scene = () => {
      const s = steppedBox([WOOD, steelBar(-1, 1500, 6500), steelBar(1, 1500, 6500)]);
      set(s.f, s.id, [s.beamIds[0]], 256);
      s.f.run('selection.move', { beamIds: s.beamIds.slice(1), vector: { x: 0, y: -1300, z: 0 } });
      expect(widths(s.f, s.id)).toEqual([256, 365]);
      return s;
    };
    const less = scene();
    less.f.run('selection.delete', { beamIds: less.beamIds.slice(2) });
    expect(widths(less.f, less.id)).toEqual([256, 285]);
    const more = scene();
    const along = putBar(more.f, { size: [20, 200], x: 4000 });
    more.f.run('beamBox.setHost', { beamBoxId: more.id, beamIds: [...more.beamIds, along] });
    expect(widths(more.f, more.id)).toEqual([256, 365]);
  });

  it('jedna strana se rozšíří a druhá zúží na stejném místě: obložení je uzavřené a nepřekrývá se', () => {
    const { f, id, beamIds } = steppedBox([WOOD, steelBar(1)]);
    set(f, id, [beamIds[0]], 256);
    const sol = solvedIn(f, id);
    expect(sol.spans.map((p) => [p.left.x, p.right.x])).toEqual([
      [-128, 128],
      [-102.5, 182.5],
    ]);
    const [t, h] = [12.5, 162];
    const outer = 256 * 3000 + 285 * 2045;
    // Vnitřek končí o desku dřív vlevo v první části (25,5) a vpravo ve druhé (54,5).
    const inner = (256 - 2 * t) * (3000 - t) - 25.5 * t + (285 - 2 * t) * (2045 - t) - 54.5 * t;
    const want = outer * h - inner * (h - t) + (outer - inner) * t;
    const volume = boxBodies(f.model, sol).reduce((a, x) => a + meshVolume(x.mesh), 0);
    expect(volume / want).toBeCloseTo(1, 6);
  });

  it('stejná hodnota u trámu i u oceli pole nespojí', () => {
    const s = short(1);
    set(s.f, s.id, s.beamIds, 256);
    const [row] = beamBoxListQuery.run(s.f.model, {});
    expect(row?.parts.map((p) => p.width)).toEqual([256, 256]);
  });
});

describe(`${DOC} 5: jedna šířka pro celý kaslík`, () => {
  it('šířka po celé délce zruší šířky částí a nic po nich nezůstane', () => {
    const { f, id } = both();
    f.run('beamBox.update', { beamBoxIds: [id], width: 400 });
    expect(boxSizes(f, id)).toEqual([[400, 5045]]);
    expect(f.model.beamBoxes[id]).not.toHaveProperty('partWidths');
    f.run('beamBox.update', { beamBoxIds: [id], width: 'auto' });
    expect(widths(f, id)).toEqual([205, 365, 205]);
  });

  it('kaslík s jednou ruční šířkou a zadanou částí: ostatní části si ji nechají', () => {
    const { f, id, beamIds } = mid();
    f.run('beamBox.update', { beamBoxIds: [id], width: 400 });
    set(f, id, beamIds, 437);
    expect(widths(f, id)).toEqual([400, 437, 400]);
  });

  it('kaslík bez trámu části nemá a neznámou část příkaz odmítne', () => {
    const { f, id, beamIds } = mid();
    expect(() => set(f, id, [beamIds[1]], 300)).toThrow(/Část kaslíku/);
    f.run('selection.delete', { beamIds });
    expect(() => set(f, id, [beamIds[0]], 300)).toThrow(/jen jednu šířku/);
  });
});

describe(`${DOC} 7: trámy přibudou, zmizí, zkopírují se`, () => {
  it('smazaná ocel: její hodnota zmizí, trám si svou nechá; Zpět vrátí obě', () => {
    const { f, id, beamIds } = both();
    f.run('selection.delete', { beamIds: beamIds.slice(1) });
    expect(boxSizes(f, id)).toEqual([[256, 5045]]);
    expect(f.model.beamBoxes[id]?.partWidths).toEqual([{ beamIds: [beamIds[0]], width: 256 }]);
    fine(f);
    f.editor.undo();
    expect(widths(f, id)).toEqual([256, 437, 256]);
  });

  it('smazaná ocel, ruční jen u ní: kaslík je zase celý podle trámu', () => {
    const { f, id, beamIds } = mid();
    set(f, id, beamIds, 437);
    f.run('selection.delete', { beamIds: beamIds.slice(1) });
    expect(boxSizes(f, id)).toEqual([[205, 5045]]);
    expect(f.model.beamBoxes[id]).not.toHaveProperty('partWidths');
  });

  it('smazaná jedna ocel ze dvou: část u oceli zůstala i s hodnotou', () => {
    const { f, id, beamIds } = both();
    f.run('selection.delete', { beamIds: beamIds.slice(2) });
    expect(widths(f, id)).toEqual([256, 437, 256]);
    fine(f);
  });

  it('přidaná ocel: nová část je podle trámu, zadané zůstanou; vyměněná ocel hodnotu převezme', () => {
    const { f, id, beamIds } = both();
    const far = putBar(f, steelBar(1, 4000, 5000));
    f.run('beamBox.setHost', { beamBoxId: id, beamIds: [...beamIds, far] });
    expect(widths(f, id)).toEqual([256, 437, 256, 285]);
    const again = putBar(f, { ...steelBar(1, 1500, 3000), x: 4121 });
    f.run('beamBox.setHost', { beamBoxId: id, beamIds: [beamIds[0], beamIds[1], again] });
    expect(widths(f, id)).toEqual([256, 437, 256]);
    fine(f);
  });

  it('smazané všechny trámy: kaslík zůstane v největší šířce bez šířek částí', () => {
    const { f, id, beamIds } = both();
    f.run('selection.delete', { beamIds });
    expect(boxSizes(f, id)).toEqual([[437, 5045]]);
    expect(f.model.beamBoxes[id]).not.toHaveProperty('partWidths');
    fine(f);
    f.editor.undo();
    expect(widths(f, id)).toEqual([256, 437, 256]);
  });

  it('kopie s trámy má vlastní hodnoty, kopie bez nich jednu šířku', () => {
    const { f, id, beamIds } = both();
    const made = f.run('selection.copy', {
      ...{ beamIds, beamBoxIds: [id], vector: { x: 1500, y: 0, z: 0 } },
    });
    const copy = made.find((x) => f.model.beamBoxes[x]) ?? '';
    expect(widths(f, copy)).toEqual([256, 437, 256]);
    const used = f.model.beamBoxes[copy]?.partWidths?.flatMap((w) => w.beamIds) ?? [];
    expect(used.some((x) => beamIds.includes(x))).toBe(false);
    f.run('selection.delete', { beamIds });
    expect(widths(f, copy)).toEqual([256, 437, 256]);
    fine(f);
  });

  it('kopie do jiného projektu: s trámy obě šířky, samotný kaslík jednu', () => {
    const { f, id, beamIds } = both();
    for (const [ids, want] of [
      [
        [...beamIds, id],
        [256, 437],
      ],
      [[id], [437]],
    ] as const) {
      const other = fixture();
      const pack = packSelection(f.model, {
        beamBoxIds: [id],
        beamIds: ids.filter((x) => x !== id),
      });
      other.run('clipboard.paste', { package: pack, storeyId: other.storeyId });
      const [copy] = solvedBoxes(other.model);
      expect(copy?.widths).toEqual(want);
      fine(other);
    }
  });

  it('zrcadlení i otočení: obě šířky zůstanou u svých částí', () => {
    const { f, id, beamIds } = both();
    f.run('selection.transform', { beamIds, mirror: { a: vec(4000, 0), b: vec(4000, 1000) } });
    expect(widths(f, id)).toEqual([256, 437, 256]);
    f.run('selection.transform', { beamIds, rotate: { center: vec(4000, 3500), angleDeg: 180 } });
    expect(widths(f, id)).toEqual([256, 437, 256]);
  });
});
