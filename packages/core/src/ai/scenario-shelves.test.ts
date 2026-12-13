// AI scénář – police, deska na stěnu a prosklená dvířka (navrh-editor-skrine 7.2 body 1–3, E4a–c): jen JSON
// voláními šatní deska na stěnu ze šablony, háčky a lišta (cabinet.addFitting), kontrola dotazem
// cabinet.fittings, police s hláškou průhybu a oprava počtem konzol, vitrína s rámovými dvířky (vlysy zvlášť)
// a kontrola legendy dotazem cabinet.parts.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-editor-skrine 7.2';

interface FitRow {
  rules: unknown[];
  cabinets: {
    id: string;
    fittings: { id: string; kind: string; host: string; items: unknown[] }[];
    spans: { boardId: string; ok: boolean; message: string | null }[];
  }[];
}
interface PartsRow {
  parts: { name: string; role: string; width: number; count: number }[];
  fittings: { name: string; count: number }[];
}

describe(`AI scénář: ${P} / police a prosklení`, () => {
  it(`${P} body 1–3 / deska na stěnu s háčky, police s průhybem, vitrína s rámovými dvířky`, () => {
    const c = start();
    const [left] = room(c);
    const make = (y: number) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          wallId: left,
          point: { x: 200, y },
          ...{ width: 800, height: 1800, depth: 400 },
        })[0],
      );

    // Bod 2: šatní deska ze šablony, další háčky a věšáková lišta na obkladové desce.
    const panel = make(900);
    c.ai.call('cabinet.fromTemplate', { cabinetId: panel, template: 'wall-panel' });
    c.ai.call('cabinet.addFitting', {
      cabinetId: panel,
      kind: 'hangerRail',
      host: 'd1',
      length: 400,
      z: 1000,
    });
    let fit = c.ai.call<FitRow>('cabinet.fittings', { cabinetId: panel });
    expect(must(fit.cabinets[0]).fittings.map((f) => f.kind)).toEqual([
      'hook',
      'mirrorClip',
      'bracket',
      'hangerRail',
    ]);

    // Bod 1: dlouhá police na dvou konzolích dá hlášku, třetí konzole ji opraví.
    const shelf = make(2200);
    c.ai.call('cabinet.fromTemplate', { cabinetId: shelf, template: 'shelf-wall' });
    c.ai.call('cabinet.setBoard', { cabinetId: shelf, boardId: 'd1', length: 1300 });
    c.ai.call('cabinet.updateFitting', { cabinetId: shelf, fittingId: 'k1', count: 2 });
    fit = c.ai.call<FitRow>('cabinet.fittings', { cabinetId: shelf });
    expect(must(must(fit.cabinets[0]).spans[0]).message).toMatch(
      /rozpětí 1 100 mm, pro DTD 18 doporučeno do 800 mm/,
    );
    c.ai.call('cabinet.updateFitting', { cabinetId: shelf, fittingId: 'k1', count: null });
    fit = c.ai.call<FitRow>('cabinet.fittings', { cabinetId: shelf });
    expect(must(must(fit.cabinets[0]).spans[0]).ok).toBe(true);

    // Bod 3: vitrína – dvířka s rámem (svislé vlysy 50, vodorovné 80), sklo kouřové.
    const vit = make(3400);
    c.ai.call('cabinet.setSpace', { cabinetId: vit, path: [], front: 'doors', shelves: 3 });
    c.ai.call('cabinet.setGlazing', {
      cabinetId: vit,
      path: [],
      kind: 'frame',
      stile: 50,
      rail: 80,
      glass: 'smoked',
    });
    const [parts] = c.ai.call<PartsRow[]>('cabinet.parts', { cabinetId: vit });
    const rows = must(parts).parts;
    expect(rows.find((r) => r.name === 'vlys svislý')).toMatchObject({ width: 50, count: 4 });
    expect(rows.find((r) => r.name === 'vlys vodorovný')).toMatchObject({ width: 80, count: 4 });
    expect(rows.find((r) => r.role === 'glass')).toMatchObject({ name: 'sklo kouřové', count: 2 });
  });
});
