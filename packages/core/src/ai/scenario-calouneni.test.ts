// AI scénář – čalounění desky (docs/STAV-calouneni.md 9): AI najde vzory dotazem, jedním příkazem dá na desku
// kosočtverce s poli a odsazením, složí vlastní vzor ze stejného tvaru a kontrola jí řekne o úchytce.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { cabinetCustomParts } from '../cabinet/custom-parts.ts';
import { cabinetFittings } from '../cabinet/handles.ts';
import type { UpholsteryRow } from '../cabinet/upholstery-rows.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createGlobalId, sequentialIds } from '../ids/index.ts';
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import { createEmptyProject } from '../model/create.ts';
import { must } from './scenario-helpers.ts';

const P = 'STAV-calouneni 9';

function live() {
  const registry = createCoreRegistry();
  const app = new Editor(createEmptyProject(sequentialIds(), 'Ukázkový dům'), {
    registry,
    newId: createGlobalId,
  });
  const ai = new AiSession(app.model, { registry, editor: app, stepPrefix: 'AI: ' });
  const run = (name: string, args: object = {}) => ai.call('command.run', { name, args });
  const made = (name: string, args: object) =>
    must((run(name, args).data as { created: string[] } | undefined)?.created[0]);
  return { app, ai, run, made, storeyId: must(Object.keys(app.model.storeys)[0]) };
}

describe(`AI scénář: ${P} – čalounění desky`, () => {
  it(`${P}: vzor z knihovny i vlastní vzor na dvířka jedním příkazem, Zpět po jednom kroku`, () => {
    const { app, run, made, storeyId } = live();
    const cabinetId = made('cabinet.create', {
      ...{ storeyId, point: { x: 0, y: 0 }, width: 900, height: 1200, depth: 400, doors: 1 },
    });
    const host = app.model.cabinets[cabinetId]?.boards.find((b) => b.role === 'door')?.id;
    const offered = run('cabinet.partTemplates', { mount: 'upholstery' }).data as {
      id: string;
      takes: object;
    }[];
    expect(offered.map((x) => x.id)).toContain('upholstery-diamonds');
    expect(offered).toHaveLength(6);

    const before = app.history.length;
    const args = { cabinetId, kind: 'upholstery', host, cols: 2, rows: 2, inset: { left: 30, right: 30 } };
    expect(run('cabinet.addFitting', { ...args, part: { template: 'upholstery-diamonds' } }).ok).toBe(true);
    expect(app.history.length).toBe(before + 1);
    const parts = () => cabinetCustomParts(app.model, must(app.model.cabinets[cabinetId]));
    expect(parts()).toHaveLength(4);
    const list = run('cabinet.fittings', { cabinetId }).data as { cabinets: { fittings: object[] }[] };
    expect(list.cabinets[0]?.fittings[0]).toMatchObject({ kind: 'upholstery', cols: 2, inset: { left: 30 } });

    // Vlastní vzor: stejný tvar cushion z jazyka šablon, jen hustší prošití.
    const lang = run('itemTemplate.language').data as {
      furnitureParts: { exampleUpholstery: CustomTemplateDef };
    };
    const definition = { ...lang.furnitureParts.exampleUpholstery, name: 'Husté kosočtverce' };
    expect(run('itemTemplate.evaluate', { definition }).data).toMatchObject({ issues: [], failed: [] });
    const template = made('itemTemplate.create', { definition });
    const fittingId = app.model.cabinets[cabinetId]?.fittings?.[0]?.id;
    const change = { cabinetId, fittingId, part: { template }, params: { rozteč: 120, rozteč_v: 120 } };
    expect(run('cabinet.updateFitting', change).ok).toBe(true);
    expect(parts()[0]?.type.name).toBe('Husté kosočtverce');

    expect(run('cabinet.check', {}).data).toEqual([]);
    run('cabinet.setSpace', { cabinetId, path: [], handle: { template: 'handleKnob' } });
    expect(JSON.stringify(run('cabinet.check', {}).data)).toMatch(/je na čalouněné ploše/);
    for (let i = 0; i < 4; i++) app.undo();
    expect(parts()).toEqual([]);
  });

  it('STAV-calouneni 12: tvar, který vzory neumí – AI ho složí z dílů, nasadí a výpis zná potah i pěnu', () => {
    const { app, run, made, storeyId } = live();
    const cabinetId = made('cabinet.create', {
      ...{ storeyId, point: { x: 0, y: 0 }, width: 700, height: 700, depth: 400, doors: 1 },
    });
    const host = app.model.cabinets[cabinetId]?.boards.find((b) => b.role === 'door')?.id;
    const lang = run('itemTemplate.language').data as {
      furnitureParts: { exampleUpholsteryShape: CustomTemplateDef };
    };
    const definition = lang.furnitureParts.exampleUpholsteryShape;
    expect(definition.parts.every((p) => p.shape.kind !== 'cushion')).toBe(true);
    expect(run('itemTemplate.evaluate', { definition }).data).toMatchObject({ issues: [], failed: [] });
    expect(run('itemTemplate.flex', { definition }).ok).toBe(true);
    const template = made('itemTemplate.create', { definition });
    const args = { cabinetId, kind: 'upholstery', host, part: { template }, thickness: 60 };
    expect(run('cabinet.addFitting', args).ok).toBe(true);
    const list = run('cabinet.fittings', { cabinetId }).data as {
      cabinets: { fittings: { id: string }[] }[];
    };
    const fittingId = list.cabinets[0]?.fittings[0]?.id;
    const rows = () => {
      const all = cabinetFittings(must(app.model.cabinets[cabinetId]), app.model);
      return must(all.find((x) => x.kind === 'upholstery')) as UpholsteryRow;
    };
    const small = rows();
    expect(small.name).toMatch(/vlastní tvar .* pěna 0,\d+ m³, potah [\d,]+ m² bez přídavku/);
    expect(run('cabinet.updateFitting', { cabinetId, fittingId, params: { křídlo: 260 } }).ok).toBe(true);
    // Delší křídla = víc potahu i pěny, šířka a výška drží desku.
    expect(rows().area).toBeGreaterThan(small.area);
    expect(rows().volume).toBeGreaterThan(small.volume);
    expect(rows().length).toBe(small.length);
    expect(run('cabinet.check', {}).data).toEqual([]);
  });
});
