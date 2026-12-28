// Testy vlastností převzetí nastavení (zadání etapy SP4: hlavní riziko je sloučení id a závislostí): nad
// náhodnými vymyšlenými projekty, výběry a režimy musí po každém převzetí projít kontrola celistvosti, prvky
// zůstat tytéž, náhled sedět s výsledkem a Zpět vrátit model bit po bitu. Projekty se stejnou řadou id zkouší
// i srážku id mezi soubory.
import { describe, expect, it } from 'vitest';
import { isLibraryBlock, type Block2D } from '../block/types.ts';
import { recordsOf } from '../clipboard/definitions.ts';
import { sameContent } from '../clipboard/remap.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { Model } from '../model/types.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { withDrawings } from './drawn.ts';
import { mutate, pick, randomParams, rng, type Rng } from './fuzz.ts';
import { STANDARDS_SLOTS } from './parts.ts';
import type { StandardsPreview } from './preview.ts';
import { errors, fromTemplate, project, projectFile, templateFile, type Project } from './testing.ts';

const P = 'navrh-sablony-pohledy / část 5';
/** Části modelu, které převzetí smí změnit; všechno ostatní (prvky, podlaží, vztahy…) musí zůstat tentýž objekt. */
const MAY_CHANGE = new Set(['display', 'project', 'joinPriorities', 'drafts', ...STANDARDS_SLOTS]);
const PROJECT_MAY_CHANGE = new Set(['templateRef', 'roomArea', 'info', 'shelfSpans']);

/** Kóty kresby bez své čáry (celistvost je hlásí jako varování); převzetí nesmí žádnou odpojit. */
const looseDims = (m: Model) => checkIntegrity(m).filter((i) => i.part === 'drafts').length;

interface Case {
  readonly target: Project;
  readonly source: unknown;
  readonly sourceModel: Model;
  readonly params: Record<string, unknown>;
}

/** Náhodný případ: zdroj a cíl (občas se stejnou řadou id, občas projekt ze šablony zdroje). */
function randomCase(seed: number): Case {
  const r: Rng = rng(seed);
  const src = project(pick(r, [1, 2, 3]));
  mutate(src, r, 2 + Math.floor(r() * 10));
  const linked = r() < 0.35;
  const target = linked ? fromTemplate(templateFile(src), pick(r, [1, 2, 3])) : project(pick(r, [1, 2, 3]));
  if (linked) mutate(src, r, 1 + Math.floor(r() * 6));
  mutate(target, r, 2 + Math.floor(r() * 10));
  const asTemplate = linked || r() < 0.5;
  const source = asTemplate ? templateFile(src, 'TPL', 2) : projectFile(src);
  return { target, source, sourceModel: src.model, params: { source, ...randomParams(src.model, r) } };
}

/** Rozdíl částí nastavení i s kresbou značek a razítek: nové záznamy a záznamy se stejným id a jiným obsahem. */
function diff(old: Model, now: Model) {
  const [before, after] = [withDrawings(old), withDrawings(now)];
  const added: string[] = [];
  const changed: string[] = [];
  // Pracovní kresba profilu patří profilu (s přepsaným na parametrický zmizí), vlastní položka zprávy není.
  const working = (slot: string, rec: unknown) => slot === 'blocks' && !isLibraryBlock(rec as Block2D);
  for (const slot of STANDARDS_SLOTS) {
    const [a, b] = [recordsOf(before, slot), recordsOf(after, slot)];
    expect(
      Object.keys(a).filter((id) => !b[id] && !working(slot, a[id])),
      `${slot}: nic nezmizí`,
    ).toEqual([]);
    for (const [id, rec] of Object.entries(b)) {
      if (working(slot, rec)) continue;
      if (!a[id]) added.push(`${slot}:${String(rec.name)}`);
      else if (!sameContent(a[id], rec)) changed.push(`${slot}/${id}`);
      else
        expect(recordsOf(now, slot)[id], `${slot}/${id}: nový objekt jen se změnou`).toBe(
          recordsOf(old, slot)[id],
        );
    }
  }
  return { added: added.sort(), changed: changed.sort() };
}

function checkApplied(c: Case, before: Model, pre: StandardsPreview): void {
  const after = c.target.model;
  expect(errors(after)).toEqual([]);
  expect(looseDims(after)).toBeLessThanOrEqual(looseDims(before) + looseDims(c.sourceModel));
  for (const key of Object.keys(before) as (keyof Model)[])
    if (!MAY_CHANGE.has(key)) expect(after[key], `část ${key} se nesmí změnit`).toBe(before[key]);
  for (const key of Object.keys(before.project) as (keyof Model['project'])[])
    if (!PROJECT_MAY_CHANGE.has(key)) expect(after.project[key]).toBe(before.project[key]);
  // Náhled je přesný: co ohlásil jako přidané a přepsané, to se stalo – a nic jiného.
  const items = pre.parts.flatMap((part) => part.items.map((i) => ({ ...i, part: part.key })));
  const defs = items.filter((i) => i.part !== 'globals');
  const d = diff(before, after);
  const slotOf = (key: string) => (key in before.display ? `display.${key}` : key);
  const added = defs.filter((i) => i.action === 'add' || i.action === 'rename');
  expect(d.added).toEqual(added.map((i) => `${slotOf(i.part)}:${i.as}`).sort());
  const over = defs.filter((i) => i.action === 'overwrite');
  expect(d.changed).toEqual(over.map((i) => `${slotOf(i.part)}/${i.targetId}`).sort());
  // Kresba na podlaží zůstane.
  for (const [id, dr] of Object.entries(before.drafts))
    if (dr.owner.kind === 'storey') expect(after.drafts[id]).toBe(dr);
  // Uložený soubor se znovu načte (projekt po převzetí je platný soubor).
  expect(parseProject(serializeProject(after)).ok).toBe(true);
}

describe(`${P}: vlastnosti převzetí nad náhodnými projekty`, () => {
  it(`${P}: po libovolném převzetí projde celistvost, prvky jsou tytéž, náhled sedí a Zpět vrátí model bit po bitu`, () => {
    let applied = 0;
    for (let seed = 1; seed <= 220; seed++) {
      const c = randomCase(seed);
      const before = c.target.model;
      const text = JSON.stringify(before);
      expect(errors(before), `semínko ${seed}: výchozí projekt`).toEqual([]);
      const pre = c.target.editor.query('project.standardsPreview', c.params);
      const r = c.target.editor.execute('project.applyStandards', c.params);
      const why = `semínko ${seed}: ${JSON.stringify({ ...c.params, source: '…' })}`;
      if (!r.ok) {
        // Odmítnutí nesmí nic změnit; pojistka celistvosti se nesmí ozvat (znamenala by chybu ve slučování).
        expect(r.error.message, why).not.toMatch(/celistvost/);
        expect(c.target.model, why).toBe(before);
        if (pre.ok) {
          const counts = (pre.data as StandardsPreview).counts;
          expect(counts.add + counts.overwrite + counts.rename, why).toBe(0);
        }
        continue;
      }
      applied++;
      expect(pre.ok, why).toBe(true);
      if (pre.ok) checkApplied(c, before, pre.data as StandardsPreview);
      // Podruhé už není co převzít (režimy jsou deterministické a ustálí se).
      const after = c.target.model;
      const again = c.target.editor.execute('project.applyStandards', c.params);
      expect(again.ok ? 'převzalo znovu' : again.error.message, why).toMatch(/Není co převzít/);
      expect(c.target.model, why).toBe(after);
      c.target.editor.undo();
      expect(c.target.model, why).toBe(before);
      expect(JSON.stringify(c.target.model), why).toBe(text);
      c.target.editor.redo();
      expect(c.target.model, why).toBe(after);
    }
    expect(applied).toBeGreaterThan(100);
  }, 120_000); // 220 náhodných projektů i s kresbou značek trvá ~30 s, v rychlé kontrole pod zátěží víc (fronta SO-3).

  it(`${P}.2: uložení do šablony nezmění projekt, šablona zůstane celistvá a bez prvků`, () => {
    for (let seed = 1; seed <= 80; seed++) {
      const r = rng(seed + 5000);
      const tpl = project(pick(r, [1, 2, 3]));
      mutate(tpl, r, 6);
      const v1 = templateFile(tpl);
      const p = r() < 0.6 ? fromTemplate(v1, pick(r, [1, 2, 3])) : project(pick(r, [1, 2, 3]));
      mutate(p, r, 8);
      const before = p.model;
      const params = { template: v1, ...randomParams(p.model, r) };
      const q = p.editor.query('template.merge', params);
      const why = `semínko ${seed}`;
      expect(p.model, why).toBe(before);
      if (!q.ok) {
        expect(q.error.message, why).not.toMatch(/celistvost/);
        continue;
      }
      const merged = (q.data as { project: Model }).project;
      expect(errors(merged), why).toEqual([]);
      expect(Object.keys(merged.elements), why).toEqual([]);
      expect(merged.storeys, why).toEqual(tpl.model.storeys);
      // Novou verzi šablony jde uložit a načíst a projekt z ní založit.
      const next = fromTemplate(templateFile(merged, 'TPL', 2), 3);
      expect(errors(next.model), why).toEqual([]);
    }
  });
});
