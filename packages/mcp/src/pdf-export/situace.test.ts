// Situace v PDF (docs/navrh-situace.md kap. 8, příklad 6): snímek je na svém místě bez jediného dotazu na internet a
// uvedení zdroje v souboru nejde vypnout.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { composeSheet, type Model } from '@bim-light/core';
import { createCoreRegistry, createGlobalId, Editor } from '@bim-light/core';
import { exported, sampleModel, shownOn } from './read-back.ts';

function onSheet(): Model {
  const e = new Editor(sampleModel('situace'), { registry: createCoreRegistry(), newId: createGlobalId });
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(r.error.message);
    return r.created[0] ?? '';
  };
  const view = Object.values(e.model.views).find((v) => v.kind === 'site');
  const sheetId = run('sheet.create', { name: 'Situace', format: { key: 'A2', landscape: true } });
  run('sheet.place', { sheetId, source: { kind: 'view', id: view?.id }, at: { x: 20, y: 60 } });
  return e.model;
}

afterEach(() => vi.unstubAllGlobals());

describe('navrh-situace S1 6: tisk do PDF bez internetu', () => {
  it('snímek, parcely i zdroj jsou na stránce, zdroj nemá vrstvu', async () => {
    const fetch = vi.fn(() => Promise.reject(new Error('offline')));
    vi.stubGlobal('fetch', fetch);
    const m = onSheet();
    const { result, doc } = await exported(m);
    expect(fetch).not.toHaveBeenCalled();
    expect(result.notes).toEqual([]);
    const all = await shownOn(doc, 1);
    expect(all.filter((x) => x.kind === 'image')).toMatchObject([{ layers: ['Letecký snímek'] }]);
    expect(all.find((x) => x.text?.includes('2281/99'))?.layers).toEqual(['Parcely']);
    expect(all.find((x) => x.text?.includes('CC BY 4.0'))?.layers).toEqual([]);
  });

  it('kresba na výkrese má velikost výřezu v měřítku pohledu', () => {
    const m = onSheet();
    const [sheet] = Object.values(m.sheets);
    const d = composeSheet(m, sheet?.id ?? '')?.drawings[0];
    // Výřez 113 × 80 m při 1 : 200 = 565 × 400 mm.
    expect([d?.rect.w, d?.rect.h].map((v) => Math.round(v ?? 0))).toEqual([565, 400]);
  });
});
