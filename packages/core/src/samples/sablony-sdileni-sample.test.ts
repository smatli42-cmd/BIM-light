// Scéna PS8 (navrh-p2b-sablony 9): obě šablony jdou exportovat? Stolek ano, trubkový stolek s parametrickým
// profilem také (profil jede v souboru); model je celistvý.
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { templateFile } from '../item-template/file.ts';
import { buildSample, findSample } from './index.ts';

describe('navrh-p2b-sablony PS8: scéna sdílení šablon', () => {
  it('navrh-p2b-sablony / PS8: dvě šablony, dva kusy, obě šablony jdou do souboru, trubka s profilem', () => {
    const m = buildSample(findSample('sablony-sdileni')!, sequentialIds());
    expect(Object.keys(m.items)).toHaveLength(2);
    const files = Object.values(m.itemTemplates).map((t) => templateFile(t, m.profiles));
    expect(files.map((f) => f.ok)).toEqual([true, true]);
    expect(files.map((f) => (f.ok ? f.value.profiles.length : -1)).sort()).toEqual([0, 1]);
    expect(checkIntegrity(m)).toEqual([]);
  });
});
