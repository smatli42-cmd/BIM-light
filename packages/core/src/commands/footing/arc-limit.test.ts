// Mez oblouku základového pasu po vlastní čáře (docs/fronta-nalezu-2.md RP3112-2): stejná jako u stěny.
import { describe, expect, it } from 'vitest';
import { solvedFooting } from '../../footing/foundation.ts';
import { vec } from '../../geometry/index.ts';
import { parseProject, serializeProject } from '../../persistence/project-file.ts';
import { fixture } from '../../testing/fixture.ts';
import { createGlobalId } from '../../ids/index.ts';
import { createCoreRegistry } from '../all.ts';
import { Editor } from '../editor.ts';

const T = 'fronta-nalezu-2 / RP3112-2';
const arc = (bulge: number, width = 4000) => ({ kind: 'arc', start: vec(0, 0), end: vec(width, 0), bulge });
const bulgeOf = (deg: number) => Math.tan((deg * Math.PI) / 180 / 4);

describe('mez oblouku pasu', () => {
  const f = fixture();
  const line = (path: object) => ({ storeyId: f.storeyId, path, typeId: 'strip-400', bottom: -1200 });
  const said = (name: string, p: object) => {
    const r = f.editor.execute(name, p);
    return r.ok ? 'prošlo' : r.error.message;
  };

  it(`${T}: pas přes 350° nebo přes kilometr se odmítne, do meze projde`, () => {
    expect(said('footing.create', line(arc(bulgeOf(355))))).toContain('Oblouk pasu smí mít nejvýš 350°');
    expect(said('footing.create', line(arc(-6000)))).toContain('nejvýš 350°');
    expect(said('footing.create', line(arc(1, 1_000_000)))).toContain('nejvýš 1 km');
    expect(said('footing.create', line(arc(bulgeOf(340))))).toBe('prošlo');
    expect(said('footing.create', line(arc(bulgeOf(-340))))).toBe('prošlo');
  });

  it(`${T}: nová čára pasu má stejnou mez; pas ze staršího souboru se otevře, kreslí a upraví dál`, () => {
    const [id = ''] = f.run('footing.create', line(arc(1))) as string[];
    expect(said('footing.update', { footingIds: [id], path: arc(bulgeOf(355)) })).toContain('nejvýš 350°');
    const was = f.model.footings[id]!;
    const place = { ...was.place, path: arc(bulgeOf(355)) } as typeof was.place;
    const old = { ...f.model, footings: { ...f.model.footings, [id]: { ...was, place } } };
    const opened = parseProject(serializeProject(old));
    const m = opened.ok ? opened.model : null;
    expect(m?.footings[id]?.place).toEqual(place);
    expect(solvedFooting(m!, id)?.bodies.length).toBeGreaterThan(0);
    const editor = new Editor(m!, { registry: createCoreRegistry(), newId: createGlobalId });
    const r = editor.execute('footing.update', { footingIds: [id], bottom: -1500 });
    expect(r.ok).toBe(true);
  });
});
