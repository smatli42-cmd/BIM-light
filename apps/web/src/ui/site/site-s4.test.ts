// Okno Ochrany a omezení v místě (navrh-situace kap. 8, etapa S4) bez obrazovky, s falešnými odpověďmi služeb.
import { expect, it } from 'vitest';
import { buildSample, SAMPLES, sequentialIds, type DownloadRequest } from '@bim-light/core';
import { Session } from '../../session/session.ts';
import { siteUi } from '../../session/site-ui.ts';
import { limitAnswer } from './fake-limits.ts';
import type { LimitsFinder } from './limits.ts';
import { closeLimits, openLimits, placeLimits, sheetsWithLimits } from './open-limits.ts';
import { dead, empty } from './site-kit.ts';

const bytes = (t: string) => new TextEncoder().encode(t);

function open(s: Session, down: (url: string) => boolean = () => false) {
  const asked: string[] = [];
  openLimits(s, {
    download: (r: DownloadRequest) => {
      asked.push(r.url);
      return down(r.url) ? dead() : Promise.resolve(bytes(limitAnswer(r.url)));
    },
  });
  return { asked, f: siteUi(s).limits as LimitsFinder };
}
const stateOf = (f: LimitsFinder, kind: string) => f.lines.find((l) => l.kind === kind)?.state;
const sample = () => {
  const s = new Session();
  const found = SAMPLES.find((x) => x.key === 'situace-omezeni');
  if (!found) throw new Error('chybí ukázka');
  s.editor.load(buildSample(found, sequentialIds()));
  return s;
};

it('navrh-situace S4 soukromí: otevření okna, vložení na výkres ani zavření nic nepošlou', () => {
  const s = sample();
  const { asked, f } = open(s);
  expect(f.when).toBe('zjištěno 25. 12. 2026');
  expect(f.lines).toHaveLength(13);
  const sheets = Object.keys(s.model.sheets).length;
  placeLimits(s, null);
  expect(Object.keys(s.model.sheets)).toHaveLength(sheets + 1);
  open(s);
  closeLimits(s);
  expect(asked).toEqual([]);
});

it('navrh-situace S4 2: mlčící služba je nezjištěno, ostatní řádky jsou vyplněné a uloží se jedním krokem', async () => {
  const { s } = empty();
  const { asked, f } = open(s, (u) => u.includes('ags.vuv.cz'));
  expect(asked).toEqual([]);
  expect(f.lines.every((l) => l.state === 'unknown')).toBe(true);
  const work = f.find();
  expect(f.lines.every((l) => l.run)).toBe(true);
  await work;
  expect(asked.length).toBeGreaterThan(20);
  expect(['zone', 'flood', 'water', 'nature'].map((k) => stateOf(f, k))).toEqual([
    'yes',
    'unknown',
    'unknown',
    'no',
  ]);
  expect(s.model.site?.limits?.rows).toHaveLength(13);
  s.editor.undo();
  expect(s.model.site?.limits).toBeUndefined();
});

it('navrh-situace S4 2: bez internetu to okno řekne a starý seznam zůstane', async () => {
  const s = sample();
  const before = s.model.site?.limits;
  const { f } = open(s, () => true);
  await f.find();
  expect(f.problem).toMatch(/Žádná služba neodpověděla/);
  expect(s.model.site?.limits).toEqual(before);
});

it('navrh-situace S4 2: starší údaj, který služba teď nepotvrdila, to u sebe řekne i tentýž den', async () => {
  const s = sample();
  const { f } = open(s, (u) => u.includes('geoportal.npu.cz'));
  await f.find();
  const zone = f.lines.find((l) => l.kind === 'zone');
  expect(zone?.state).toBe('yes');
  expect(zone?.older).toBe('teď nezjištěno, údaj z 25. 12. 2026');
  expect(f.lines.find((l) => l.kind === 'tree')?.older).toBeNull();
});

it('navrh-situace S4: zavření uprostřed zjišťování nic neuloží', async () => {
  const { s } = empty();
  const { f } = open(s);
  const work = f.find();
  closeLimits(s);
  await work;
  expect(s.model.site?.limits).toBeUndefined();
});

it('navrh-situace S4 3: na výkrese, kde seznam už je, se nevloží podruhé', () => {
  const s = sample();
  const [has] = sheetsWithLimits(s.model);
  const before = has?.drawings.length;
  open(s);
  placeLimits(s, has?.id ?? null);
  expect(s.model.sheets[has?.id ?? '']?.drawings).toHaveLength(before ?? 0);
  expect(siteUi(s).limits).toBeNull();
});
