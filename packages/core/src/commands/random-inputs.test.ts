// Příkazy s náhodnými parametry (základ 6, revize 12-29): ať AI pošle cokoli, příkaz buď řekne proč ne a model nechá,
// nebo ho změní tak, že všechny odkazy sedí, půdorys jde nakreslit, soubor otevřít a Zpět vrátí začátek.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import type { Model } from '../model/types.ts';
import { sameContent } from '../model/unchanged.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import {
  idPool,
  NothingToPick,
  randomSource,
  randomValue,
  type RandomSource,
} from '../testing/random-params.ts';
import { drawView } from '../view/draw-view.ts';
import { createCoreRegistry } from './all.ts';
import { Editor } from './editor.ts';

/** Nejméně pokusů; když jich projde málo (každý nový příkaz výběr posune), zkouší se dál, nejvýš trojnásobek. */
const TRIES = 90;
const ENOUGH = 20;
const SAMPLE_KEYS = ['dum', 'vikyr-typ', 'schodiste-u', 'docasne-koty-prvky', 'stresni-okna'];

const registry = createCoreRegistry();
const commands = registry.list();
const broken = (m: Model) => new Set(checkIntegrity(m, { errorsOnly: true }).map((i) => i.message));
const skipped = (m: Model) =>
  Object.values(m.views)
    .slice(0, 2)
    .flatMap((v) => (drawView(m, v.id).skipped ?? []).map((x) => `${x.kind} ${x.id}: ${x.reason}`));

/** Příkaz a parametry, které model aspoň občas přijme (nejvýš pět pokusů); prvek, který v domě není, přeskočí. */
function attempt(e: Editor, r: RandomSource): { name: string; params: unknown } | null {
  const c = r.pick(commands);
  const pool = idPool(e.model);
  let params: unknown = null;
  try {
    for (let i = 0; i < 5; i++) {
      params = randomValue(c.params, `${c.name}/`, pool, r);
      if (e.dryRun(c.name, params).result.ok) break;
    }
  } catch (x) {
    if (x instanceof NothingToPick) return null;
    throw x;
  }
  return { name: c.name, params };
}

describe('základ 6: příkaz s libovolnými parametry nepoškodí model', () => {
  it.each(SAMPLE_KEYS)(
    'základ 6: %s – náhodná řada příkazů, celistvost, kresba, soubor a Zpět',
    (key) => {
      const start = buildSample(must(SAMPLES.find((s) => s.key === key)), sequentialIds());
      const e = new Editor(start, { registry, newId: sequentialIds(500_000), historyLimit: 1000 });
      const r = randomSource(20_261_229 + key.length);
      const known = new Set([...broken(start), ...skipped(start)]);
      const problems: string[] = [];
      let done = 0;
      for (let i = 0; i < TRIES || (done <= ENOUGH && i < 3 * TRIES); i++) {
        const c = attempt(e, r);
        if (!c) continue;
        const was = e.model;
        const res = e.execute(c.name, c.params);
        if (!res.ok) {
          expect(e.model, c.name).toBe(was);
          expect(res.error.message.length, c.name).toBeGreaterThan(5);
          continue;
        }
        done++;
        for (const p of [...broken(e.model), ...skipped(e.model)])
          if (!known.has(p)) {
            known.add(p);
            problems.push(`${c.name} ${JSON.stringify(c.params)} → ${p}`);
          }
      }
      expect(problems).toEqual([]);
      expect(done).toBeGreaterThan(ENOUGH);
      const file = parseProject(serializeProject(e.model));
      expect(file.ok && sameContent(file.model, e.model)).toBe(true);
      while (e.undo());
      expect(sameContent(e.model, start)).toBe(true);
    },
    120_000,
  );
});
