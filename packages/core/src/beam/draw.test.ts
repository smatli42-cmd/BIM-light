import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { sectionContent } from '../section/content.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { beamProject } from '../testing/beam-fixture.ts';

const lines = (prims: readonly Primitive[], role: string) =>
  prims.flatMap((p) => (p.kind === 'line' && p.source.role === role ? [p] : []));
const of = (prims: readonly Primitive[], id: string) => prims.filter((p) => p.source.elementId === id);

describe('rozhodnutí 11 / krovy S4a: kresba trámu z modelu', () => {
  it('české zvyklosti: trám nad rovinou řezu čárkovaně, pod ní plně', () => {
    const { ed, beam, viewId } = beamProject();
    const high = beam({ role: 'purlin', start: { x: 0, y: 0, z: 2500 }, end: { x: 5000, y: 0, z: 2500 } });
    const low = beam({ role: 'collar', start: { x: 0, y: 2000, z: 300 }, end: { x: 5000, y: 2000, z: 300 } });
    const prims = drawView(ed.model, viewId).primitives;
    const above = lines(of(prims, high), 'trám nad řezem');
    expect(above).toHaveLength(1);
    expect(above[0]?.kind === 'line' && above[0].stroke.lineType).toBe('dash-double-dot-fine');
    expect(lines(of(prims, high), 'trám pod řezem')).toHaveLength(0);
    const below = lines(of(prims, low), 'trám pod řezem');
    expect(below[0]?.kind === 'line' && below[0].stroke.lineType).toBe('solid');
  });

  it('základ 5, ČSN 01 3420: sloupek (příčný řez) – hrubá a střední kříž, jemná šrafa dřeva a osa', () => {
    const { ed, beam, run, viewId } = beamProject();
    const post = beam({ role: 'post', start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 0, z: 2600 } });
    run('view.setDetail', { viewId, detail: 'medium' });
    const prims = of(drawView(ed.model, viewId).primitives, post);
    // Svislý sloupek: jen průřez, obrys nad / pod řezem by ležel přesně na něm.
    expect(lines(prims, 'trám nad řezem')).toHaveLength(0);
    const cut = lines(prims, 'trám v řezu');
    expect(cut).toHaveLength(1);
    expect(cut[0]?.kind === 'line' && cut[0].stroke.pen).toBe(5);
    expect(prims.some((p) => p.kind === 'hatch')).toBe(false);
    expect(lines(prims, 'kříž průřezu')).toHaveLength(2);
    run('view.setDetail', { viewId, detail: 'fine' });
    const fine = of(drawView(ed.model, viewId).primitives, post);
    const hatch = fine.find((p) => p.kind === 'hatch');
    expect(hatch?.kind === 'hatch' && hatch.hatch.name).toBe('Dřevo');
    run('view.setDetail', { viewId, detail: 'coarse' });
    const coarse = of(drawView(ed.model, viewId).primitives, post);
    expect(coarse.some((p) => p.kind === 'hatch')).toBe(false);
    expect(lines(coarse, 'kříž průřezu')).toHaveLength(2);
    run('view.setDetail', { viewId, detail: 'fine' });
    const rafter = beam({ role: 'rafter', start: { x: 0, y: 0, z: 0 }, end: { x: 3000, y: 0, z: 3000 } });
    expect(lines(of(drawView(ed.model, viewId).primitives, rafter), 'osa trámu')).toHaveLength(1);
  });

  it('základ 11: stávající trám kreslí funkce grafiky jako stávající (filtr rekonstrukce)', () => {
    const { ed, beam, viewId } = beamProject();
    const a = beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 3000, y: 0, z: 0 }, status: 'existing' });
    const b = beam({ start: { x: 0, y: 900, z: 0 }, end: { x: 3000, y: 900, z: 0 } });
    expect(of(drawView(ed.model, viewId).primitives, a).length).toBeGreaterThan(0);
    expect(of(drawView(ed.model, viewId).primitives, b).length).toBeGreaterThan(0);
  });

  it('rozhodnutí 19: příčný řez krovem – proříznutá krokev je plocha ve skutečné výšce, další vazba v pohledu', () => {
    const { ed, beam, run } = beamProject();
    const r1 = beam({ role: 'rafter', start: { x: 0, y: 0, z: 0 }, end: { x: 4000, y: 0, z: 3000 } });
    const r2 = beam({ role: 'rafter', start: { x: 0, y: 1000, z: 0 }, end: { x: 4000, y: 1000, z: 3000 } });
    const [sec] = run('section.create', {
      points: [
        { x: -1000, y: 0 },
        { x: 5000, y: 0 },
      ],
      direction: 'left',
    });
    const content = sectionContent(ed.model, ed.model.sections[sec as string] ?? fail());
    const cut = content.cut.find((c) => c.elementId === r1);
    expect(cut?.category).toBe('beam');
    expect(cut?.top).toBeGreaterThan(2900);
    expect(cut?.materialIds).toEqual(['mat-timber-c24']);
    expect(content.seen.find((c) => c.elementId === r2)?.depth).toBe(960);
    const prims = drawSection(ed.model, sec as string).primitives;
    // Krokev proříznutá ve své rovině = podélný řez: bez úhlopříček (ČSN 01 3420, beam/csn.ts).
    expect(lines(of(prims, r1), 'kříž průřezu')).toHaveLength(0);
  });
});

function fail(): never {
  throw new Error('chybí řez');
}
