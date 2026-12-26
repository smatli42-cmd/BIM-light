// AI scénář – sestava a pracovní deska (maketa-menu-nabytku, etapa 6): „dej ke zdi kuchyňskou linku 3 m, dřez vyměň s první
// skříňkou, přidej úzkou skříňku, desku zaobli a rozděl, dej varnou desku s digestoří“; stejné příkazy jako levý panel.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const M = 'maketa-menu-nabytku 6';

interface Assembly {
  id: string;
  name: string;
  members: { id: string; mark: string; name: string }[];
  worktopIds: string[];
}
interface Top {
  id: string;
  cabinetIds: string[];
  joints: number[];
  pieces: { length: number }[];
}

describe(`AI scénář: ${M} / linka, kusy, pracovní deska, vestavby`, () => {
  it(`${M}: linka jedním krokem, přeskládání, spoj desky, varná deska a digestoř`, () => {
    const c = start();
    const [left] = room(c);
    const made = c.ai.call<string[]>('assembly.createRow', {
      ...{ kind: 'kitchen', wallId: left, point: { x: 200, y: 2000 }, width: 2400 },
    });
    const id = must(made[0]);
    const get = () => must(c.ai.call<Assembly[]>('assembly.list').find((x) => x.id === id));
    expect(get().name).toBe('Kuchyňská linka');
    expect(get().worktopIds).toHaveLength(1);

    const [first, sink] = [must(made[1]), must(made[2])];
    c.ai.call('assembly.moveMember', { assemblyId: id, memberId: sink, side: 'left' });
    const [narrow] = c.ai.call<string[]>('assembly.addCabinet', {
      assemblyId: id,
      nextTo: first,
      width: 300,
    });
    c.ai.call('assembly.setSize', { assemblyId: id, height: 920 });

    const top = () => must(c.ai.call<Top[]>('worktop.list').find((w) => w.id === get().worktopIds[0]));
    expect(top().cabinetIds).toContain(narrow);
    c.ai.call('worktop.update', { worktopId: top().id, joints: [1200] });
    expect(top().pieces.map((p) => p.length)).toEqual([1200, 1500]);
    // „Úzkou skříňku rozšiř na 400 a čela celé linky dej v jednom dekoru.“
    c.ai.call('assembly.setSize', { assemblyId: id, memberId: narrow, width: 400 });
    expect(top().pieces.map((p) => p.length)).toEqual([1200, 1600]);
    const material = must(c.ai.call<{ id: string }[]>('material.list')[0]);
    c.ai.call('assembly.setMaterial', {
      assemblyId: id,
      roles: ['door', 'drawerFront'],
      materialId: material.id,
    });

    const on = (template: string, cabinet: string) =>
      must(
        c.ai.call<string[]>('item.place', {
          template,
          mount: { kind: 'face', side: 'top', host: { worktop: top().id, cabinet }, u: 300, v: 280 },
        })[0],
      );
    on('sink', sink);
    const hob = on('hob', must(made[4]));
    expect(c.ai.call<string[]>('appliance.placeHood', { hobId: hob })).toHaveLength(1);
  });

  it(`${M}: pracovní deska na jediné skříňce založí sestavu sama`, () => {
    const c = start();
    const [cab] = c.ai.call<string[]>('cabinet.createFromTemplate', {
      ...{ template: 'kitchen-base', storeyId: c.storeyId, point: { x: 1000, y: 1000 } },
    });
    const made = c.ai.call<string[]>('worktop.create', { cabinetIds: [cab], assembly: true });
    expect(c.ai.call<Assembly[]>('assembly.list').map((x) => x.id)).toEqual([made[1]]);
  });
});
