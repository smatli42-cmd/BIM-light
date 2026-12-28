// Nic se nedělá dvakrát (pokyn uživatele 2026-12-28): každá část modelu, která není prvek, projde (a) šablonou
// do nového projektu a (b) převzetím do prázdného projektu, s vlastní položkou v každé části. Nová část modelu
// bez zařazení nebo bez receptu v full-project.ts = červený test.
import { describe, expect, it } from 'vitest';
import { recordsOf } from '../clipboard/def-rules.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { RECORD_PARTS } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import { ITEM_PARTS } from '../rules/items.ts';
import { TEMPLATE_ELEMENT_PARTS } from '../template/strip.ts';
import { withDrawings } from './drawn.ts';
import { fullProject, OWN } from './full-project.ts';
import { GLOBAL_ITEMS } from './globals.ts';
import { STANDARDS_PARTS, STANDARDS_SLOTS } from './parts.ts';
import { errors, fromTemplate, preview, project, projectFile, templateFile } from './testing.ts';

const P = 'pokyn uživatele 2026-12-28 / šablona nese všechno kromě modelu';
const DISPLAY_SLOTS = STANDARDS_SLOTS.filter((s) => s.startsWith('display.'));
/** Části, které šablona ponese: všechny definice kromě těch, které patří prvkům. */
const CARRIED = RECORD_PARTS.filter((p) => !ITEM_PARTS.includes(p) && !TEMPLATE_ELEMENT_PARTS.includes(p));
const SLOTS = [...new Set([...DISPLAY_SLOTS, ...STANDARDS_SLOTS, ...CARRIED])];

/** Kóty kresby, které ztratily svou čáru (celistvost to hlásí jen jako varování). */
const loose = (m: Model) =>
  checkIntegrity(m)
    .filter((i) => i.part === 'drafts')
    .map((i) => i.message);
const own = (m: Model, slot: string) => Object.values(recordsOf(m, slot)).find((r) => r.name === OWN);
const full = fullProject(1, SLOTS);

describe(P, () => {
  it(`${P}: zkušební projekt má vlastní položku v každé části a je celistvý`, () => {
    expect(SLOTS.filter((s) => !own(full.model, s))).toEqual([]);
    expect(errors(full.model)).toEqual([]);
    expect(loose(full.model)).toEqual([]);
  });

  it(`${P}: (a) nový projekt ze šablony má vlastní položku každé části i s kresbou a všechna nastavení`, () => {
    const made = fromTemplate(templateFile(full), 5).model;
    const [a, b] = [withDrawings(full.model), withDrawings(made)];
    for (const slot of SLOTS) {
      // Budova bez podlaží by v novém projektu neměla smysl; ostatní se nese celé.
      if (slot === 'buildings') continue;
      const [mine, theirs] = [own(a, slot), own(b, slot)];
      if (slot === 'storeys' || slot === 'views') expect(theirs?.name, slot).toBe(OWN);
      else expect(theirs, slot).toEqual(mine);
    }
    for (const g of GLOBAL_ITEMS) expect(g.get(made), g.key).toEqual(g.get(full.model));
    expect(errors(made)).toEqual([]);
    expect(loose(made)).toEqual([]);
  });

  it(`${P}: (b) Převzít nastavení do prázdného projektu přinese totéž jedním krokem Zpět, podruhé není co`, () => {
    for (const source of [templateFile(full), projectFile(full)]) {
      const t = project(2);
      const before = t.model;
      t.run('project.applyStandards', { source });
      expect(STANDARDS_SLOTS.filter((s) => !own(t.model, s))).toEqual([]);
      expect(errors(t.model)).toEqual([]);
      expect(loose(t.model)).toEqual([]);
      const again = preview(t, { source, mode: 'overwrite' });
      const differs = again.parts.flatMap((p) =>
        p.items.filter((i) => i.state !== 'same').map((i) => `${p.key}/${i.name}`),
      );
      expect(differs).toEqual([]);
      expect(again.parts.map((p) => p.key).sort()).toEqual(STANDARDS_PARTS.map((p) => p.key).sort());
      t.editor.undo();
      expect(t.model).toBe(before);
    }
  });

  it(`${P}: (c) Uložit do šablony zapíše totéž do prázdné šablony`, () => {
    const empty = templateFile(project(3));
    const r = full.query<{ project: Model }>('template.merge', { template: empty });
    expect(STANDARDS_SLOTS.filter((s) => !own(r.project, s))).toEqual([]);
    expect(errors(r.project)).toEqual([]);
    expect(loose(r.project)).toEqual([]);
    const made = fromTemplate(templateFile(r.project), 6).model;
    expect(STANDARDS_SLOTS.filter((s) => !own(made, s))).toEqual([]);
  });
});
