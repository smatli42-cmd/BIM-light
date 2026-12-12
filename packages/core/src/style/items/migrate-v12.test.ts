// Základy 9 a 31: migrace zobrazení 12 → 13 a projektu 78 → 79 (NZ1) – významy čar a `parts` → `items`.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import { createEmptyProject } from '../../model/create.ts';
import { SCHEMA_VERSION } from '../../model/types.ts';
import { parseProject, serializeProject } from '../../persistence/project-file.ts';
import { fixture } from '../../testing/fixture.ts';
import { DISPLAY_PACKAGE_FORMAT, exportDisplayPackage, parseDisplayPackage } from '../package.ts';
import { DISPLAY_SCHEMA_VERSION } from '../presets/create.ts';
import { partVisible } from '../parts.ts';
import { defaultLineMeanings } from './meanings.ts';
import { displayV12toV13, projectV78toV79 } from './migrate-v12.ts';

type Obj = Record<string, unknown>;

/** Projekt, jak ho uložila verze 78: bez významů čar, s `parts` ve stylu, pohledu a řezu. */
function v78(): Obj {
  const m = JSON.parse(serializeProject(createEmptyProject(sequentialIds(), 'Starý'))) as Obj;
  const display = m['display'] as Obj;
  const { lineMeanings: _lm, ...rest } = display;
  const styles = rest['styles'] as Record<string, Obj>;
  const styleId = Object.keys(styles)[0] as string;
  styles[styleId] = { ...styles[styleId], parts: { 'window.planHardware': true, 'window.sills': false } };
  const views = m['views'] as Record<string, Obj>;
  const viewId = Object.keys(views)[0] as string;
  views[viewId] = { ...views[viewId], styleId, local: { parts: { 'window.sills': true } } };
  return { ...m, schemaVersion: 78, display: { ...rest, schemaVersion: 12 }, views };
}

describe('základ 9: migrace 78 → 79 (významy čar, položky kresby místo podprvků)', () => {
  it('základ 9: verze schématu odpovídají migraci', () => {
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(79);
    expect(DISPLAY_SCHEMA_VERSION).toBeGreaterThanOrEqual(13);
  });

  it('základ 9: starý projekt dostane tovární významy čar a parts se stanou items.visible', () => {
    const next = projectV78toV79(v78());
    const display = next['display'] as Obj;
    // Významy schodiště přibyly až ve verzi 14 (migrate-v83.ts).
    const { stairs: _s, stairsAbove: _a, stairsHidden: _h, ...v13 } = defaultLineMeanings();
    // Migrace je zmrazená: nad řezem tehdejší dvojčerchovaná (dnes výchozí drobná, STAV-okna-dvere RC 50).
    expect(display['lineMeanings']).toEqual({ ...v13, above: { pen: 5, lineType: 'dash-double-dot' } });
    expect(display['schemaVersion']).toBe(13);
    const style = Object.values(display['styles'] as Record<string, Obj>)[0] as Obj;
    expect(style['parts']).toBeUndefined();
    expect(style['items']).toEqual({
      'window.planHardware': { visible: true },
      'window.sills': { visible: false },
    });
    const view = Object.values(next['views'] as Record<string, Obj>)[0] as Obj;
    expect(view['local']).toEqual({ items: { 'window.sills': { visible: true } } });
  });

  it('základ 9: soubor verze 78 se otevře a co bylo vidět, je vidět dál', () => {
    const r = parseProject(JSON.stringify(v78()));
    if (!r.ok) throw new Error(r.error);
    expect(r.migratedFrom).toBe(78);
    const view = Object.values(r.model.views)[0]!;
    expect(partVisible(r.model.display, view, 'window.sills')).toBe(true);
    expect(partVisible(r.model.display, view, 'window.planHardware')).toBe(true);
    expect(r.model.display.lineMeanings.above).toEqual({ pen: 5, lineType: 'dash-double-dot' });
  });

  it('základ 9: řez s místní úpravou se převede také; prázdné parts nezanechají prázdné items', () => {
    const data = {
      ...v78(),
      sections: {
        s1: { id: 's1', local: { parts: { 'beam.tag': true } } },
        s2: { id: 's2', local: { parts: {} } },
      },
    };
    const sections = projectV78toV79(data)['sections'] as Record<string, Obj>;
    expect(sections['s1']?.['local']).toEqual({ items: { 'beam.tag': { visible: true } } });
    expect(sections['s2']?.['local']).toEqual({});
  });

  it('základ 31: balíček zobrazení verze 12 jde dál importovat', () => {
    const display = v78()['display'] as Obj;
    const r = parseDisplayPackage(JSON.stringify({ format: DISPLAY_PACKAGE_FORMAT, ...display }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.settings.lineMeanings).toBeUndefined();
    const style = Object.values(r.settings.styles)[0]!;
    expect(style.items?.['window.planHardware']).toEqual({ visible: true });
  });

  it('základ 31 / kontrola NZ1: starý balíček (bez významů čar) v režimu „nahradit“ nepřepíše významy čar projektu', () => {
    const f = fixture();
    f.run('display.setLineMeanings', { meanings: { above: { pen: 2 } } });
    const old = JSON.stringify({ format: DISPLAY_PACKAGE_FORMAT, ...(v78()['display'] as Obj) });
    f.run('display.import', { json: old, mode: 'replace' });
    expect(f.model.display.lineMeanings.above.pen).toBe(2);
    // Balíček z dnešní verze významy čar nese a v režimu „nahradit“ je přenese.
    const other = fixture();
    other.run('display.setLineMeanings', { meanings: { above: { pen: 4 } } });
    f.run('display.import', { json: exportDisplayPackage(other.model.display), mode: 'replace' });
    expect(f.model.display.lineMeanings.above.pen).toBe(4);
  });

  it('základ 9: krok je opakovatelný – už převedená data nezmění', () => {
    const once = displayV12toV13(v78()['display'] as Obj);
    expect(displayV12toV13(once)).toEqual(once);
  });
});
