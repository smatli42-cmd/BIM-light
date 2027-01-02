// Celková šířka tabulky: nadpis skupiny a sloupec s obrázkem (docs/STAV-styly-tabulek.md 4). Data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { tablePlaces } from '../sheet/schedule-preview.ts';
import { must, project, T, texts, width } from './testing.ts';

describe(`${T} 4`, () => {
  it(`${T} 4: dlouhý nadpis skupiny se v úzké tabulce zalomí`, () => {
    const { f, draw, look, places } = project();
    f.run('storey.update', { storeyId: f.storeyId, name: 'Přízemí s krytou terasou a zahradou' });
    const heading = () => texts(draw()).filter((t) => /Přízemí|terasou|zahradou/.test(t.text)).length;
    expect(heading()).toBe(1);
    const height = () => places().rows.find((r) => r.kind === 'group');
    const before = (height()?.top ?? 0) - (height()?.bottom ?? 0);
    look({ totalWidth: 40 });
    expect(heading()).toBeGreaterThan(1);
    expect((height()?.top ?? 0) - (height()?.bottom ?? 0)).toBeGreaterThan(before);
  });

  it(`${T} 4: tabulka s obrázky má celkovou šířku přesně, obrázek se nezmenší`, () => {
    const m = buildSample(must(findSample('styly-tabulek')), sequentialIds());
    const def = must(Object.values(m.schedules).find((s) => s.source === 'doors'));
    const editor = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    for (const totalWidth of [180, 400]) {
      expect(editor.execute('schedule.setLook', { scheduleId: def.id, totalWidth })).toMatchObject({
        ok: true,
      });
      const t = must(tablePlaces(editor.model, def.id));
      expect(t.width).toBeCloseTo(totalWidth);
      for (const c of t.columns) expect(width(c)).toBeGreaterThanOrEqual(c.least ?? 4);
    }
  });
});
