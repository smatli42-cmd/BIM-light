// Předvolba okna Převzít nastavení u šablony projektu (návrhy 30. 12., B5): totéž co project.templateStatus.
import {
  parseTemplate,
  projectFromTemplate,
  sequentialIds,
  serializeTemplate,
  templateModel,
  type Model,
  type StandardsPreview,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { ANY_CHANGE, pickByState, summaryText } from './selection.ts';
import { autoOf, NOTHING, paramsOf, previewOf, startChoice, type Choice } from './standards-state.ts';

const T = 'návrhy 12-30 / B5';

const fileOf = (m: Model, version: number, id = 'TPL'): unknown =>
  JSON.parse(
    serializeTemplate({
      id,
      name: 'Kancelář',
      description: '',
      version,
      savedAt: '',
      project: templateModel(m),
    }),
  );

function must(s: Session, name: string, params: unknown) {
  const r = s.run(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
}

const setLayer = (s: Session, typeId: string, thickness: number) =>
  must(s, 'wallType.updateLayer', { typeId, layerIndex: 0, thickness });
const layerOf = (s: Session, typeId: string) => s.model.wallTypes[typeId]?.bands[0]?.layers[0]?.thickness;

/** Kancelářská šablona a projekt z ní se čtrnácti stěnami typu, který se v šabloně změní. */
function setup() {
  const office = new Session();
  const [typeId = '', other = ''] = Object.keys(office.model.wallTypes);
  setLayer(office, typeId, 160);
  const t = parseTemplate(fileOf(office.model, 1));
  if (!t.ok) throw new Error(t.error);
  let n = 0;
  const s = new Session(projectFromTemplate(t.template, () => `P${++n}-${sequentialIds(9)()}`, 'Dům'));
  for (let i = 0; i < 14; i++) {
    const y = i * 3000;
    must(s, 'wall.create', {
      storeyId: s.storeyId,
      typeId,
      path: { kind: 'line', start: { x: 0, y }, end: { x: 4000, y } },
    });
  }
  return { office, s, typeId, other };
}

const data = (s: Session, file: unknown, c: Choice): StandardsPreview => {
  const r = previewOf(s, 'from', file, c);
  if (!r.ok) throw new Error(r.error);
  return r.data;
};
const picked = (c: Choice) => c.picked['wallTypes'] ?? [];

describe(T, () => {
  it(`${T} 1: izolace 160 → 200 jen v šabloně: předvoleno přepsat, „změní 14 prvků“, shodné s dotazem pro AI`, () => {
    const { office, s, typeId } = setup();
    setLayer(office, typeId, 200);
    const v2 = fileOf(office.model, 2);
    const c = startChoice(s, 'from', v2);
    expect(picked(c)).toEqual([typeId]);
    const p = data(s, v2, c);
    expect(p.parts.find((x) => x.key === 'wallTypes')?.mode).toBe('overwrite');
    expect(summaryText(p)).toContain('změní 14 prvků');
    const status = s.editor.query('project.templateStatus', { template: v2 });
    const ai = (status.ok ? status.data : {}) as { update: unknown; modes: unknown };
    expect(paramsOf(c)).toEqual({ parts: ai.update, modes: ai.modes });
  });

  it(`${T} 2: typ změněný v projektu nebo na obou stranách zůstane, i když se jiný typ přepíše`, () => {
    const { office, s, typeId, other } = setup();
    setLayer(office, typeId, 200);
    setLayer(office, other, 77);
    setLayer(s, other, 88);
    const v2 = fileOf(office.model, 2);
    const c = startChoice(s, 'from', v2);
    expect(picked(c)).toEqual([typeId]);
    must(s, 'project.applyStandards', { source: v2, ...paramsOf(c) });
    expect([layerOf(s, typeId), layerOf(s, other)]).toEqual([200, 88]);
    // Zaškrtne-li uživatel celou část, předvolené „přepsat“ skončí a vlastní úprava zůstane; po odškrtnutí platí zas.
    s.editor.undo();
    const p = data(s, v2, NOTHING);
    expect(autoOf(p, { wallTypes: [typeId, other] })).not.toHaveProperty('wallTypes');
    expect(autoOf(p, { wallTypes: [typeId] })).toMatchObject({ wallTypes: 'overwrite' });
    // Rychlá volba „Vše, co se liší“ typy nepřepisuje, jako dosud.
    const all = { ...NOTHING, picked: pickByState(data(s, v2, NOTHING), ANY_CHANGE) };
    expect(data(s, v2, all).counts.overwrite).toBe(0);
  });

  it(`${T} 3: jiná šablona nepředvolí nic`, () => {
    const { office, s, typeId } = setup();
    setLayer(office, typeId, 200);
    expect(startChoice(s, 'from', fileOf(office.model, 2, 'JINA'))).toEqual(NOTHING);
  });

  it(`${T} 4: bez potvrzení se nic nezmění, po něm jeden krok Zpět vrátí všechno`, () => {
    const { office, s, typeId } = setup();
    setLayer(office, typeId, 200);
    const v2 = fileOf(office.model, 2);
    const before = s.model;
    const c = startChoice(s, 'from', v2);
    expect(s.model).toBe(before);
    must(s, 'project.applyStandards', { source: v2, ...paramsOf(c) });
    expect(layerOf(s, typeId)).toBe(200);
    s.editor.undo();
    expect(s.editor.model).toEqual(before);
  });
});
