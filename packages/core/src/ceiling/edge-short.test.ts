// Zkouška vydání 2 (dlouhý běh, semínko 2): točité schodiště ukousne z okraje podhledového ostrůvku tak krátké kusy,
// že se po odsazení smrsknou do bodu. Prázdný obrys pak shodil 3D i otočení pohledu.
import { describe, expect, it } from 'vitest';
import { planePolygon } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { Editor } from '../commands/editor.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { ceilingFaces } from './edge-bodies.ts';
import { solvedCeilings } from './solve.ts';

const Z = 'zkouška vydání 2';

describe(`${Z}: hrana podhledu kratší než její odsazení`, () => {
  it(`${Z}: obrys bez plochy není mnohoúhelník a nic neshodí`, () => {
    expect(planePolygon([])).toEqual([]);
    expect(planePolygon([vec(0, 0), vec(10, 0)])).toEqual([]);
  });

  it(`${Z}: ostrůvek, do kterého zasahuje točité schodiště, má hrany a tělesa`, () => {
    const base = buildSample(findSample('3d-na-vykrese')!, sequentialIds());
    const e = new Editor(base, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const storeyId = Object.values(base.storeys).find((s) => s.elevation === 0)!.id;
    const run = (name: string, params: object) => expect(e.execute(name, params).ok, name).toBe(true);
    run('ceiling.createIsland', { storeyId, center: vec(5400, 3400) });
    const place = { origin: vec(4000, 1500), direction: 90, width: 900 };
    run('stair.createPreset', { storeyId, shape: 'curved', ...place });
    const faces = solvedCeilings(e.model).flatMap((s) => ceilingFaces(e.model, s));
    expect(faces.length).toBeGreaterThan(0);
  });
});
