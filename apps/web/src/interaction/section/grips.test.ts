// Úchopy a tahy v okně řezu a pohledu (revize 61-3; pravidla-interakce: úchopy v řezu, základ 25).
import { sectionStoreyLevels } from '@bim-light/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { driveSection, sampleSession, sectionNamed, shapeBox } from '../../testing/section-driver.ts';
import { dimensioned, room } from './scene.ts';

const T = 'pravidla-interakce / úchopy v řezu';
const top = (r: ReturnType<typeof room>) => r.s.model.elements[r.right];

afterEach(() => vi.unstubAllGlobals());

describe(`${T}: horní a spodní hrana prvku`, () => {
  it(`${T}: tažení vršku stěny (Alt) změní výšku jedním příkazem, Zpět ji vrátí`, () => {
    const r = room();
    const { s, d, right } = r;
    d.click(5850, 500);
    const before = top(r);
    d.drag({ x: 5850, y: 3000 }, { x: 5850, y: 3400 }, { alt: true });
    const moved = d.runs.splice(0);
    expect(moved.map((x) => x.name)).toEqual(['element.setEdgeLevel']);
    expect(moved[0]?.params).toMatchObject({ elementId: right, edge: 'top', z: 3400 });
    d.key('z', { ctrl: true });
    expect(s.model.elements[right]).toEqual(before);
  });

  it(`${T}: bez Altu se hrana přichytí k hraně stropu a tracker to řekne`, () => {
    const { d } = room();
    d.click(5850, 500);
    d.move(5850, 3000);
    d.press();
    d.move(5850, 2690);
    expect(d.tracker()[0]).toMatch(/^Výška \(.+\): 2740$/);
    d.release();
    expect(d.runs.at(-1)?.params).toMatchObject({ z: 2740 });
  });

  it(`${T}: klik na úchop, napsané číslo a Enter; Esc rozdělaný tah zruší bez příkazu`, () => {
    const { d } = room();
    d.click(5850, 500);
    d.names();
    d.click(5850, 3000);
    d.move(5850, 3100);
    d.type('2500');
    expect(d.tracker()).toEqual([expect.stringMatching(/^Výška.*: 2500▏$/)]);
    d.key('Backspace');
    expect(d.tracker()[0]).toMatch(/250▏$/);
    d.type('0');
    d.key('Enter');
    expect(d.runs.splice(0)).toMatchObject([{ name: 'element.setEdgeLevel', params: { z: 2500 } }]);
    d.move(5850, 2500);
    d.press();
    d.move(5850, 2000, { alt: true });
    d.key('Escape');
    d.release();
    expect(d.names()).toEqual([]);
    expect(d.tracker()).toEqual([]);
  });

  it(`${T}: klik na úchop a druhý klik = bez držení tlačítka`, () => {
    const { d, right } = room();
    d.click(5850, 500);
    d.click(5850, 3000);
    d.move(5850, 3300, { alt: true });
    d.press();
    d.release();
    expect(d.runs).toMatchObject([
      { name: 'element.setEdgeLevel', params: { elementId: right, edge: 'top', z: 3300 } },
    ]);
  });
});

describe(`${T}: konec trámu`, () => {
  /** Krokev v rovině řezu ukázky „tram-v-rezu“ (vybraná klikem). */
  function rafter() {
    const s = sampleSession('tram-v-rezu');
    const sec = sectionNamed(s.model, 'Řez A');
    const d = driveSection(s, sec.id);
    // Vaznice kolmo k řezu nemá konce od sebe; krokev vede přes 4,5 m.
    const beam = Object.values(s.model.elements).find(
      (e) => e.category === 'beam' && shapeBoxOk(s.model, sec.id, e.id),
    )!;
    d.click(5000, 4000);
    return { s, d, sec, beam };
  }
  const shapeBoxOk = (m: Parameters<typeof shapeBox>[0], sec: string, id: string) => {
    try {
      const b = shapeBox(m, sec, id);
      return b.u1 - b.u0 > 4000;
    } catch {
      return false;
    }
  };

  it(`${T}: tažení konce krokve volá beam.moveEnd, tracker ukazuje délku, Esc zruší`, async () => {
    const { s, d, sec, beam } = rafter();
    const { beamEndsInSection } = await import('@bim-light/core');
    expect(d.picked()).toEqual({ beamIds: [beam.id] });
    if (beam.category !== 'beam') return;
    const [a, b] = beamEndsInSection(s.model, sec, beam);
    d.names();
    d.move(b!.u, b!.z);
    d.press();
    d.move(b!.u - 300, b!.z - 300, { alt: true });
    expect(d.tracker()[0]).toMatch(/^Délka: \d+$/);
    d.release();
    expect(d.runs.splice(0)).toMatchObject([
      { name: 'beam.moveEnd', params: { beamId: beam.id, end: b!.end } },
    ]);
    d.move(a!.u, a!.z);
    d.press();
    d.move(a!.u + 500, a!.z, { alt: true });
    d.key('Escape');
    d.release();
    expect(d.names()).toEqual([]);
  });

  it('standard-rucni-kresleni 2.4: číslo napsané při posunu konce trámu je jeho délka v řezu (RR-101)', async () => {
    const { s, d, sec, beam } = rafter();
    const { beamEndsInSection } = await import('@bim-light/core');
    if (beam.category !== 'beam') return;
    const ends = () => beamEndsInSection(s.model, sec, s.model.elements[beam.id] as typeof beam);
    const [, b] = ends();
    d.move(b!.u, b!.z);
    d.press();
    d.move(b!.u - 300, b!.z - 300, { alt: true });
    [...'3000'].forEach((k) => d.key(k));
    expect(d.tracker()[0]).toContain('3000');
    d.key('Enter');
    d.release();
    const [p, q] = ends();
    expect(Math.hypot(p!.u - q!.u, p!.z - q!.z)).toBeCloseTo(3000, 0);
    expect(s.typed.len).toBe('');
  });
});

describe(`${T}: úrovně podlaží`, () => {
  const level = (r: ReturnType<typeof room>) => sectionStoreyLevels(r.s.model, r.sec.id)[0]!;

  it(`${T}: tažení konce čáry do strany mění jen tento pohled (section.setStoreyLevelExtent po 10 mm)`, () => {
    const r = room();
    const l = level(r);
    r.d.drag({ x: l.x1, y: 0 }, { x: l.x1 + 503, y: 0 });
    expect(r.d.runs).toMatchObject([
      { name: 'section.setStoreyLevelExtent', params: { storeyId: l.storeyId, end: 'right', x: l.x1 + 500 } },
    ]);
  });

  it(`${T}: tažení textu mění úroveň podlaží, klik na výšku se zeptá, dvojklik na název přejmenuje`, () => {
    const r = room();
    const l = level(r);
    const parts = findHead(r, l);
    r.d.drag(parts.name, { x: parts.name.x, y: parts.name.y + 200 });
    expect(r.d.runs.splice(0)).toMatchObject([{ name: 'storey.update', params: { storeyId: l.storeyId } }]);
    r.d.key('z', { ctrl: true });
    vi.stubGlobal('window', { prompt: () => '150' });
    r.d.click(parts.value.x, parts.value.y);
    expect(r.d.runs.splice(0)).toMatchObject([
      { name: 'storey.update', params: { storeyId: l.storeyId, elevation: 150 } },
    ]);
    r.d.key('z', { ctrl: true });
    vi.stubGlobal('window', { prompt: () => 'Přízemí' });
    r.d.dbl(parts.name.x, parts.name.y);
    expect(r.s.model.storeys[l.storeyId]?.name).toBe('Přízemí');
  });
});

/** Místa textů značky úrovně (název a výška) nad koncem čáry – najde je zkusmo klikem bez tahu. */
function findHead(r: ReturnType<typeof room>, l: { x1: number; z: number }) {
  const { v } = r.d;
  const end = v.toScreen({ x: l.x1, y: l.z });
  const found: Partial<Record<'name' | 'value', { x: number; y: number }>> = {};
  let asked = 0;
  vi.stubGlobal('window', { prompt: () => (asked++, null) });
  for (let dy = -40; dy <= 40; dy += 4)
    for (let dx = -10; dx <= 90; dx += 5) {
      const w = v.toWorld({ x: end.x + dx, y: end.y + dy });
      asked = 0;
      r.d.click(w.x, w.y);
      if (asked) found.value ??= w;
      asked = 0;
      if (!found.value || dy > -40) r.d.dbl(w.x, w.y);
      // Dvojklik na název se zeptá jednou (klik na výšku se ptá při každém puštění).
      if (asked === 1) found.name ??= w;
    }
  r.d.names();
  if (!found.name || !found.value) throw new Error(`Značka úrovně nenalezena: ${JSON.stringify(found)}`);
  return found as Record<'name' | 'value', { x: number; y: number }>;
}

describe(`${T}: kóty, popisy a 2D kresba`, () => {
  it(`${T}: tažení výškové kóty ji posune po hraně, pod hranou ji překlopí`, () => {
    const { d, level } = dimensioned();
    d.drag({ x: 5000, y: 3000 }, { x: 5400, y: 2900 });
    expect(d.runs).toEqual([
      { name: 'levelDim.move', params: { levelDimId: level, at: expect.closeTo(5400, 3), below: true } },
    ]);
  });

  it(`${T}: tažení délkové kóty posune kótovací čáru; klik u čísla otevře pole a změní rozměr`, () => {
    const { s, d, dim } = dimensioned();
    d.drag({ x: 6600, y: 700 }, { x: 6900, y: 700 });
    expect(d.runs.splice(0)).toMatchObject([{ name: 'sectionDim.update', params: { dimId: dim } }]);
    expect(s.valueEdit).toBeNull();
    const at = s.model.sectionDims[dim]!.offset;
    d.click(at, 1370);
    expect(s.valueEdit?.value).toBe('2740');
    s.valueEdit?.commit('2600');
    expect(d.runs.at(-1)).toMatchObject({ name: 'sectionDim.setValue', params: { dimId: dim, value: 2600 } });
  });

  it(`${T}: klik na kótu mimo číslo pole neotevře`, () => {
    const { s, d } = dimensioned();
    d.click(6600, 300);
    expect(s.valueEdit).toBeNull();
    expect(d.names()).toEqual([]);
  });

  it(`${T}: tažení popisu skladby posune jeho kolečko (compositionTag.move)`, () => {
    const { d, tag } = dimensioned();
    d.drag({ x: 3000, y: 3400 }, { x: 3200, y: 3500 });
    expect(d.runs).toMatchObject([{ name: 'compositionTag.move', params: { tagId: tag } }]);
    const { x, y } = d.runs[0]!.params['delta'] as { x: number; y: number };
    expect([x, y]).toEqual([expect.closeTo(200, 3), expect.closeTo(100, 3)]);
  });

  it(`${T}: tažení úchytu vybrané 2D čáry posune bod (draft.setVertex)`, () => {
    const { d, line } = dimensioned();
    d.click(800, 500);
    d.drag({ x: 1500, y: 500 }, { x: 1600, y: 1300 }, { alt: true });
    expect(d.runs).toMatchObject([{ name: 'draft.setVertex', params: { draftId: line, index: 1 } }]);
    expect(d.runs[0]?.params['point']).toEqual({ x: expect.closeTo(1600, 3), y: expect.closeTo(1300, 3) });
  });
});
