// AI scénář (hlášení uživatele 2026-11-28): stěna připojená ke střeše končí pod pozednicí, která na ní leží,
// a volba Vršek „Nespojeno“ (wall.setHeight s detachRoof) ji od střechy odpojí – jen JSON voláními nástrojů,
// stejný výsledek jako info box stěny.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface TopRow {
  wallId: string;
  attachedRoofId: string | null;
  flatTop: number;
  minTop: number;
  maxTop: number;
  profile: { x: number; z: number }[];
  plate: { coreTop: number; core: string; outer: string; fill: boolean } | null;
}

describe('AI scénář: pozednice na koruně zdi a odpojení vršku od střechy', () => {
  it('pozednice po okapové zdi zastaví vršek zdi na svém spodním líci; Nespojeno vršek odpojí', () => {
    const c = start();
    const walls = room(c);
    c.ai.call('wall.setHeight', {
      wallIds: walls,
      height: { baseOffset: 0, top: { kind: 'height', value: 1000 } },
    });
    const r1 = must(c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'));
    c.ai.call('roof.create', {
      storeyId: c.storeyId,
      typeId: r1.id,
      rect: { a: { x: -300, y: -300 }, b: { x: 6300, y: 4300 } },
      shape: 'gable',
      slope: 40,
      refOffset: 1000,
    });
    c.ai.call('wall.attachRoof', { wallIds: walls });
    const tops = () => c.ai.call<TopRow[]>('wall.roofTop', { wallIds: walls });
    // Okapová zeď nahoře (y = 4000…4300) – pozednice 160 × 160 s horním lícem na ref. čáře 1000.
    const eave = must(tops().find((t) => t.maxTop < 2000 && t.minTop > 900));
    c.ai.call('beam.create', {
      storeyId: c.storeyId,
      role: 'wallplate',
      vAlign: 'top',
      start: { x: -300, y: 4150, z: 1000 },
      end: { x: 6300, y: 4150, z: 1000 },
    });
    const eaves = tops().filter((t) => t.maxTop < 2000);
    const cut = must(eaves.find((t) => t.wallId === eave.wallId));
    // Uživatel 1. 1. 2027 („Ano, u všech“): nosná vrstva rovně pod pozednicí, nad ní výplň až ke krokvím.
    expect(cut.minTop).toBeLessThan(1000);
    expect(cut.maxTop).toBe(eave.maxTop);
    expect(new Set(cut.profile.map((p) => p.z))).toEqual(new Set([cut.minTop]));
    expect(cut.plate).toMatchObject({ coreTop: cut.minTop, core: 'flat', outer: 'sheathing', fill: true });
    c.ai.call('wall.setPlateDetail', { wallIds: [eave.wallId], core: 'slope' });
    const old = must(tops().find((t) => t.wallId === eave.wallId));
    expect(old.plate?.core).toBe('slope');
    c.ai.call('wall.setPlateDetail', { wallIds: [eave.wallId], core: 'flat', fill: false });
    expect(must(tops().find((t) => t.wallId === eave.wallId)).plate).toMatchObject({
      core: 'flat',
      fill: false,
    });
    // Věnec pod pozednicí (navrh-podkrovi-detaily 5): zapnout, přečíst z výkazu, zrušit.
    c.ai.call('wall.setRingBeam', { wallIds: walls, height: 200 });
    const [sid] = c.ai.call<string[]>('schedule.create', { name: 'Věnce', source: 'ring-beams' });
    expect(JSON.stringify(c.ai.call('schedule.table', { scheduleId: sid }))).toContain('300 × 200');
    c.ai.call('wall.setRingBeam', { wallIds: walls, on: false });
    c.ai.call('wall.setHeight', {
      wallIds: [eave.wallId],
      height: { baseOffset: 0, top: { kind: 'height', value: 800 } },
      detachRoof: true,
    });
    const free = must(tops().find((t) => t.wallId === eave.wallId));
    expect([free.attachedRoofId, free.maxTop]).toEqual([null, 800]);
  });
});
