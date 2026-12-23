// Revize 2026-12-24 (RD-42): díl krovu, vikýře a otvor schodiště do jiného projektu – jako kopie v projektu je
// samostatný. Krov ani vikýř vybrat nejde, takže celé podlaží s krovem dřív zkopírovat nešlo.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { storeyItems } from '../rules/items.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { ClipPackage } from './types.ts';

describe('STAV-kopie-mezi-projekty: díl z generátoru se zkopíruje jako samostatný prvek', () => {
  it.each(['krov-generator', 'vikyr-typ', 'schodiste-otvor'])('RD-42: celé podlaží ukázky %s', (key) => {
    const source = buildSample(
      SAMPLES.find((s) => s.key === key)!,
      sequentialIds(),
    );
    const editor = new Editor(source, { registry: createCoreRegistry(), newId: sequentialIds(5) });
    for (const storeyId of Object.keys(source.storeys)) {
      const items = storeyItems(source, storeyId);
      if (!items.length) continue;
      const pack = editor.query('clipboard.pack', { ids: items.map((i) => i.id) });
      if (!pack.ok) throw new Error(pack.error.message);
      const f = fixture();
      f.run('clipboard.paste', {
        package: pack.data as ClipPackage,
        storeyId: f.storeyId,
        point: { x: 0, y: 0 },
      });
      const count = (list: readonly { kind: string }[]) =>
        list.filter((i) => ['wall', 'slab', 'roof', 'beam', 'slabOpening'].includes(i.kind)).length;
      expect(count(storeyItems(f.model, f.storeyId))).toBe(count(items));
      expect(checkIntegrity(f.model, { errorsOnly: true })).toEqual([]);
    }
  });
});
