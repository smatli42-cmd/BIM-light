import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { ArchiveVersion } from './archive.ts';
import { MemoryArchive } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';

const T = 'revize kódu / ukládání do prohlížeče';

/** Úložiště, jehož první zápis průběžné verze počká na povel (pomalý zápis). */
class SlowFirstWrite extends MemoryArchive {
  release: () => void = () => undefined;
  private first = true;
  override async putVersion(v: ArchiveVersion) {
    if (this.first && v.kind === 'auto') {
      this.first = false;
      await new Promise<void>((done) => (this.release = done));
    }
    return super.putVersion(v);
  }
}

const clock = () => {
  let t = Date.UTC(2026, 11, 2, 8, 0);
  return () => new Date((t += 60_000));
};

describe(T, () => {
  it(`${T} 05-4: zápisy verzí jdou za sebou – později zavolané ruční uložení rozhodne o ukazateli`, async () => {
    const store = new SlowFirstWrite();
    const archive = new ProjectArchive(store, clock());
    const f = fixture();
    const auto = archive.save({ model: f.model, kind: 'auto', dirty: true });
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const manual = archive.save({ model: f.model, kind: 'manual', dirty: false, label: 'A.bim' });
    // Ruční uložení dostane čas doběhnout (bez fronty by předběhlo pomalé průběžné).
    for (let i = 0; i < 50; i++) await Promise.resolve();
    store.release();
    const [, m] = await Promise.all([auto, manual]);
    const meta = await store.getMeta(f.model.project.id);
    expect(m.ok && meta?.head === m.versionId).toBe(true);
    expect(meta?.dirty).toBe(false);
  });

  it(`${T} 02-5: když dochází místo, nejdřív se uklidí starší průběžné verze a zápis se zkusí znovu`, async () => {
    const store = new MemoryArchive();
    const archive = new ProjectArchive(store, clock());
    const f = fixture();
    for (let i = 0; i < 6; i++) {
      f.run('storey.create', { name: `NP${i}`, elevation: 3000 * (i + 1), height: 3000 });
      await archive.save({ model: f.model, kind: 'auto', dirty: true });
    }
    store.quota = 1e12;
    store.quota = ((await store.estimate())?.usage ?? 0) + 10;
    f.run('storey.create', { name: 'poslední', elevation: 30000, height: 3000 });
    const r = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect(r.ok).toBe(true);
    const latest = await archive.loadLatest(f.model.project.id);
    expect(latest.ok && latest.model).toEqual(f.model);
    expect((await archive.versions(f.model.project.id)).length).toBeLessThanOrEqual(4);
  });

  it(`${T} 02-5: když ani úklid nestačí, zůstane chyba s příznakem kvóty`, async () => {
    const store = new MemoryArchive();
    const archive = new ProjectArchive(store, clock());
    store.quota = 10;
    const r = await archive.save({ model: fixture().model, kind: 'auto', dirty: true });
    expect(r).toMatchObject({ ok: false, quota: true });
  });
});
