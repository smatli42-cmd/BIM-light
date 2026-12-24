// Krov po zrcadlení střechy (docs/revize/2026-12-24-data-ai.md RD-94): smazané, zamčené i navázané trámy
// zůstanou na své straně střechy.
import { describe, expect, it } from 'vitest';
import type { Beam } from '../beam/types.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems } from '../rules/items.ts';

const X = 3000;
const MIRROR = { mirror: { a: vec(X, 0), b: vec(X, 1000) } };
const model = (key: string) =>
  buildSample(
    SAMPLES.find((s) => s.key === key)!,
    sequentialIds(),
  );
const editor = (m: Model) => new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
const beams = (m: Model) =>
  Object.values(m.elements).filter((e): e is Beam => e.category === 'beam' && !!e.generator);

/** Celý model zrcadlený podle svislé osy X. */
function mirrored(m: Model): Model {
  const sel: Record<string, string[]> = {};
  for (const it of allItems(m)) {
    const key = CROSS_RULES[it.kind]?.selectionKey;
    if (key) (sel[key] ??= []).push(it.id);
  }
  const e = editor(m);
  const r = e.execute('selection.transform', { ...sel, ...MIRROR });
  if (!r.ok) throw new Error(r.error.message);
  return e.model;
}

/** Střed trámu v půdorysu; `flip` = na zrcadleném místě. */
const spot = (b: Beam, flip = false) => {
  const x = (b.start.x + b.end.x) / 2;
  return `${Math.round((flip ? 2 * X - x : x) / 5)} ${Math.round((b.start.y + b.end.y) / 10)}`;
};
const spots = (m: Model, flip = false) =>
  beams(m)
    .map((b) => `${b.role} ${spot(b, flip)}`)
    .sort();

describe('revize 2026-12-24 RD-94: krov zrcadlené střechy zůstane na své straně', () => {
  it.each(['krov-generator', 'dum-podkrovi'])('RD-94: %s – každý trám zůstane týmž trámem', (key) => {
    const m = model(key);
    const after = mirrored(m);
    const at = (x: Model, flip: boolean) => Object.fromEntries(beams(x).map((b) => [b.id, spot(b, flip)]));
    expect(at(after, false)).toEqual(at(m, true));
  });

  it('RD-94: smazaná krokev chybí a zamčená se nezdvojí na zrcadleném místě', () => {
    const e = editor(model('krov-generator'));
    const locked = () => beams(e.model).filter((b) => b.generator?.locked).length;
    const was = locked();
    const front = beams(e.model).filter((b) => /^r0:\d+$/.test(b.generator?.key ?? ''));
    expect(front.length).toBeGreaterThan(5);
    e.execute('beam.delete', { beamIds: [front[2]!.id] });
    e.execute('beam.move', { beamIds: [front[4]!.id], vector: vec(100, 0) });
    const m = e.model;
    expect(locked()).toBe(was + 1);
    expect(spots(mirrored(m))).toEqual(spots(m, true));
  });
});
