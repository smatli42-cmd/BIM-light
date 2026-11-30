// AI scénář – krov S4c (plné vazby, 2026-11-30): uživatelův první projekt – půdní vestavba se zachovaným
// krovem. Jen JSON voláními: střecha, stávající krov předvolbou stojaté stolice, zaměřená poloha jedné
// plné vazby (roofFrame.trusses → roofFrame.moveTruss), zámek celého krovu, nová střecha (sklon) – krov
// zůstane; pak ležatá stolice na druhé střeše a návrat generátoru.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Truss {
  truss: string;
  along: number;
  beamIds: string[];
  locked: boolean;
}
interface Row {
  id: string;
  role: string;
  end: { z: number };
  locked: boolean;
  status: string;
}

const P = 'rozhodnutí 11 / krov S4c';

describe(`AI scénář: ${P}`, () => {
  it(`${P} / stávající krov podle zaměření: vygenerovat, posunout vazbu, zamknout, nová střecha`, () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; name: string }[]>('roofType.list').find((t) => t.name.startsWith('Šikmá')),
    ).id;
    const roof = (x: number) =>
      must(
        c.ai.call<string[]>('roof.create', {
          storeyId: c.storeyId,
          typeId,
          rect: { a: { x, y: 0 }, b: { x: x + 10000, y: 8000 } },
          shape: 'gable',
          slope: 45,
          refOffset: 600,
        })[0],
      );
    const roofId = roof(0);
    c.ai.call('roofFrame.create', { roofId, preset: 'standing2', status: 'existing', trussSpacing: 4000 });
    const [t0] = c.ai.call<Truss[]>('roofFrame.trusses', { roofId });
    c.ai.call('roofFrame.moveTruss', { roofId, truss: must(t0).truss, along: -150 });
    expect(c.ai.call<Truss[]>('roofFrame.trusses', { roofId })[0]?.along).toBe(must(t0).along - 150);
    c.ai.call('roofFrame.lock', { roofId });
    const rows = () => c.ai.call<Row[]>('beam.list', {});
    const tops = rows().map((r) => r.end.z);
    c.ai.call('roof.update', { roofIds: [roofId], slope: 42 });
    expect(rows().map((r) => r.end.z)).toEqual(tops);
    expect(rows().every((r) => r.locked && r.status === 'existing')).toBe(true);

    // Ležatá stolice na druhé střeše; návrat generátoru u prvního krovu ho přepočítá na nový sklon.
    const lyingId = roof(20000);
    c.ai.call('roofFrame.create', { roofId: lyingId, preset: 'lying2' });
    const list = c.ai.call<{ roofId: string; settings: { trussKind: string } }[]>('roofFrame.list', {});
    expect(list.find((f) => f.roofId === lyingId)?.settings.trussKind).toBe('lying');
    c.ai.call('roofFrame.update', { roofId, restoreAll: true });
    expect(c.ai.call<Truss[]>('roofFrame.trusses', { roofId }).every((t) => !t.locked)).toBe(true);
  });
});
