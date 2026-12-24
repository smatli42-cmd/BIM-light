// Výškové kóty v řezu na kótách terénu, které jsou ve skupině (docs/revize/2026-12-24-data-ai.md): přenos změny
// je smaže s hláškou jako ostatní kóty na nahrazených prvcích (zachování čeká na rozhodnutí 08-2).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { allWalls } from '../wall/queries.ts';

describe('revize 2026-12-24 RD-99: úprava propojené instance a výškové kóty v řezu', () => {
  it('RD-99: kóta v řezu nezůstane viset na smazané kótě terénu a příkaz to ohlásí', () => {
    const m = buildSample(
      SAMPLES.find((s) => s.key === 'rezy-praporky')!,
      sequentialIds(),
    );
    const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const run = (name: string, params: unknown): string[] => {
      const r = e.execute(name, params);
      if (!r.ok) throw new Error(r.error.message);
      return [...(r.created ?? [])];
    };
    const memberIds = [...allWalls(m).map((w) => w.id), ...Object.keys(m.planLevelDims)];
    const [groupId] = run('group.create', { memberIds });
    run('group.copy', { groupId, vector: { x: 30000, y: 0 } });
    const copied = allWalls(e.model).filter((w) => !memberIds.includes(w.id));
    expect(copied).toHaveLength(allWalls(m).length);
    const r = e.execute('wall.setCoping', { wallIds: [copied[0]!.id], coping: {} });
    // Přenos obsah původní skupiny nahradil.
    expect(memberIds.some((id) => !e.model.elements[id] && !e.model.planLevelDims[id])).toBe(true);
    expect(JSON.stringify(r)).toContain('Přenos změny do propojených skupin smazal');
    expect(checkIntegrity(e.model).filter((i) => i.severity === 'error')).toEqual([]);
  });
});
