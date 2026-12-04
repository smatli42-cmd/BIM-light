// Scéna slouceni-koty (kolo 7 oprav z revize): to, co má uživatel zkusit, funguje nad postavenou scénou.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { dimensionLine } from '../dimension/align.ts';
import { measureDimension } from '../dimension/measure.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { Model } from '../model/types.ts';
import { allWalls } from '../wall/queries.ts';
import { buildSample } from './build.ts';
import { findSample } from './index.ts';

/** Kóty jako „hodnota@poloha čáry“ (y u vodorovné, x u svislé čáry), seřazené. */
const rows = (m: Model) =>
  Object.values(m.dimensions)
    .map((d) => {
      const l = dimensionLine(m, d);
      const at = l ? Math.round(Math.abs(l.dir.x) > 0.5 ? l.start.y : l.start.x) : 0;
      return `${Math.round(measureDimension(m, d))}@${at}`;
    })
    .sort();

describe('revize 09-2: scéna slouceni-koty', () => {
  it('revize 09-2: Smazat uzel na scéně – úseky u uzlu a celkové délky se spojí, ostatní kóty a čáry zůstanou', () => {
    const newId = sequentialIds();
    const built = buildSample(findSample('slouceni-koty')!, newId);
    const editor = new Editor(built, { registry: createCoreRegistry(), newId });
    // Levá část dolní stěny (0–3000) a její konec v uzlu x = 3000.
    const left = allWalls(built).find(
      (w) => w.path.start.y === 0 && w.path.end.y === 0 && w.path.start.x + w.path.end.x === 3000,
    );
    const end = left?.path.end.x === 3000 ? 'end' : 'start';
    expect(rows(built)).toMatchInlineSnapshot(`
      [
        "1000@-1100",
        "1000@-1100",
        "1000@-2000",
        "1300@-1100",
        "1800@-1100",
        "2500@-2000",
        "3500@-1100",
        "4000@7000",
        "8600@-1500",
      ]
    `);
    const r = editor.execute('wall.deleteNode', { wallId: left?.id, end });
    expect(r).toMatchObject({ ok: true });
    expect(allWalls(editor.model)).toHaveLength(4);
    expect(rows(editor.model)).toMatchInlineSnapshot(`
      [
        "1000@-1100",
        "1000@-1100",
        "1300@-1100",
        "1800@-1100",
        "3500@-1100",
        "3500@-2000",
        "4000@7000",
        "8600@-1500",
      ]
    `);
    expect(checkIntegrity(editor.model)).toEqual([]);
    expect(editor.undo()).toBe(true);
    expect(editor.model).toEqual(built);
  });
});
