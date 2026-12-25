import { describe, expect, it } from 'vitest';
import { analyze, justification, lostCommands, problems, schemaValue } from './hlidac-zmen.mjs';

const T = 'postup-ci-prepinace / hlídač změn';
const none = { commits: 0, from: 84, to: 84 };

const PATCH = `diff --git a/packages/core/src/wall/a.test.ts b/packages/core/src/wall/a.test.ts
--- a/packages/core/src/wall/a.test.ts
+++ b/packages/core/src/wall/a.test.ts
@@ -3 +3 @@
-  it('stěna 1: délka', () => {
+  it.skip('stěna 1: délka', () => {
@@ -9,0 +9 @@
-  test('stěna 2: tloušťka', () => {
`;

describe(`${T}: rozbor rozdílu`, () => {
  it(`${T} 1: smazaný test, přeskočený test, ubytý test a změněný zlatý snímek se najdou`, () => {
    const found = analyze(
      'D\tpackages/core/src/slab/b.test.ts\nM\ttools/vzory/zlate-snimky.json\nR100\tx.test.ts\ty.test.ts\n',
      PATCH,
    );
    expect(found.deleted).toEqual(['packages/core/src/slab/b.test.ts']);
    expect(found.golden).toEqual(['tools/vzory/zlate-snimky.json']);
    expect(found.skipped).toHaveLength(1);
    expect(found.testDelta).toBe(-1);
  });

  it(`${T} 2: přejmenovaný test (rozdělení souboru) není smazaný`, () => {
    expect(analyze('R087\ta.test.ts\tb.test.ts\n', '').deleted).toEqual([]);
  });

  it(`${T} 3: přesun testu mezi soubory počet nemění`, () => {
    const moved = `+++ b/x.test.ts\n+  it('a', () => {\n+++ b/y.test.ts\n-  it('a', () => {\n`;
    expect(analyze('', moved).testDelta).toBe(0);
  });
});

describe(`${T}: zdůvodnění a výsledek`, () => {
  const bad = {
    deleted: ['a.test.ts'],
    skipped: ['x'],
    golden: ['tools/vzory/zlate-snimky.json'],
    testDelta: -2,
  };

  it(`${T} 4: bez zdůvodnění 4 problémy, se zdůvodněním žádný`, () => {
    expect(problems(bad, justification(['oprava stěny']), none)).toHaveLength(4);
    const why = justification([
      'oprava stěny\n\nTesty: starý test nahradil test vlastností\nSnímky: nová scéna',
    ]);
    expect(problems(bad, why, none)).toEqual([]);
  });

  it(`${T} 5: volnější věta stačí (rozdělení testů, zlaté snímky)`, () => {
    expect(justification(['rozdělení testů stěn do souborů']).tests).toBe(true);
    expect(justification(['nové zlaté snímky deska']).golden).toBe(true);
    expect(justification(['test: nový případ']).tests).toBe(false);
  });

  it(`${T} 6: SCHEMA_VERSION – jeden commit o +1 v pořádku, dva commity nebo skok ne`, () => {
    const ok = { deleted: [], skipped: [], golden: [], testDelta: 0 };
    const why = justification(['']);
    expect(problems(ok, why, { commits: 1, from: 84, to: 85 })).toEqual([]);
    expect(problems(ok, why, { commits: 2, from: 84, to: 86 })).toHaveLength(2);
    expect(schemaValue('export const SCHEMA_VERSION = 84;')).toBe(84);
  });

  it(`${T} 7: příkaz ubylý ze seznamu rozhraní chce řádek „Rozhraní: …“, přesun čárky ne`, () => {
    const patch = `--- a/tools/ui-prikazy.json\n+++ b/tools/ui-prikazy.json\n-  "wall.trim",\n-  "zone.move",\n+  "zone.move"\n`;
    const found = { deleted: [], skipped: [], golden: [], testDelta: 0, lostUi: lostCommands(patch) };
    expect(found.lostUi).toEqual(['wall.trim']);
    expect(problems(found, justification(['nová podoba panelu stěny']), none)).toHaveLength(1);
    expect(problems(found, justification(['panel\n\nRozhraní: nahradil ho nástroj Do rohu']), none)).toEqual(
      [],
    );
  });
});
