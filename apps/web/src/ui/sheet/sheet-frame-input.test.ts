// Výkres s vlastním rámečkem a výběr oknem v okně výkresu (připomínka uživatele 2026-12-13, kontrola rozdílu):
// kresba výkresu se přichytí k rámečku, který je vidět; okno výběru do prázdna nezruší ovládání kreseb pohledů
// (klik do prázdna odznačí kresbu, úchyt ořezu jde chytit i z vnější strany). Ukázková data jsou vymyšlená.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { SheetDrafts, sheetOutline } from './sheet-drafts.ts';
import { SheetInput } from './sheet-input.ts';
import { PaperViewport } from './sheet-render.ts';

vi.mock('../../flags.ts', async (orig) => ({
  ...(await orig<typeof import('../../flags.ts')>()),
  flag: (name: string) => name === 'v3b' || name === 'v3',
}));

const T = 'připomínka uživatele 2026-12-13 / rámeček výkresu, kontrola rozdílu';

function setup() {
  const s = new Session(buildSample(findSample('vykresy') as Sample, sequentialIds()));
  const sheet = Object.values(s.model.sheets).find((x) => x.drawings.length > 0)!;
  const v = new PaperViewport();
  v.zoomToBox(-10, -10, 450, 310);
  const input = new SheetInput(
    s,
    sheet.id,
    v,
    () => undefined,
    () => undefined,
  );
  const drafts = new SheetDrafts(s, sheet.id, v, (p) => input.onDrawing(p));
  return { s, sheet, v, input, drafts };
}

describe('okno výkresu s rámečkem a výběrem oknem', () => {
  it(`${T}: přichycení kresby výkresu bere rámeček výkresu (vlastní okraje)`, () => {
    const { s, sheet } = setup();
    s.run('sheet.setFrame', { sheetIds: [sheet.id], left: 30, bottom: 15 });
    expect(sheetOutline(s.model, sheet.id)).toMatchObject({ x: 30, y: 15 });
  });

  it(`${T}: stisk do prázdna pustí událost i ovládání kreseb (odznačí kresbu), okno výběru přesto běží`, () => {
    const { sheet, v, input, drafts } = setup();
    const d = sheet.drawings[0]!;
    input.selected = d.id;
    const empty = v.toScreen({ x: 2, y: 2 });
    expect(drafts.down(empty, 0, false, false)).toBe(false);
    input.down(empty, 0);
    expect(input.selected).toBe(null);
    expect(drafts.move(v.toScreen({ x: 40, y: 40 }), false, false)).toBe(true);
    drafts.up();
  });

  it(`${T}: úchyt ořezu vybrané kresby z vnější strany pásu – okno výběru nezačne`, () => {
    const { s, sheet, v, input } = setup();
    const r = input.composed()!.drawings[0]!.rect;
    input.selected = sheet.drawings[0]!.id;
    const outside = { x: r.x - v.px(3), y: r.y + r.h / 2 };
    expect(input.onDrawing(outside)).toBe(true);
    void s;
  });
});
