import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawRoomElevation } from './draw.ts';
import { annotationFacts } from '../section/facts.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { elevationLook, KEY_PLAN_FILL } from './look.ts';
import { elevationPanels } from './panels.ts';

/** Místnost 1.02 z náčrtu uživatele: 6 × 5 m, u severní stěny krátká příčka (volný konec v místnosti). */
export function roomWithPartition() {
  const f = fixture();
  f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(6000, 5000),
  });
  const [partition] = f.run('wall.create', {
    storeyId: f.storeyId,
    typeId: f.type('Příčka 125'),
    path: { kind: 'line', start: vec(4000, 5000), end: vec(4000, 3200) },
  });
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 2000), name: 'Místnost' });
  const [id] = f.run('roomElevation.create', { roomId });
  return { f, id: id as string, roomId: roomId as string, partition: partition as string };
}

const prims = (f: ReturnType<typeof fixture>, id: string, role: string) =>
  drawRoomElevation(f.model, id).primitives.filter((p) => p.source.role === role);
const textsOf = (f: ReturnType<typeof fixture>, id: string, role: string) =>
  prims(f, id, role).flatMap((p) => (p.kind === 'text' ? [p.text] : []));

describe('fronta PR1210-1: orientační půdorys na výkrese obkladu', () => {
  it('fronta PR1210-1 / 1: stěny jednotnou šedou výplní bez šrafy, písmeno u každého líce i na příčce, razítko', () => {
    const { f, id } = roomWithPartition();
    const plan = prims(f, id, 'orientační půdorys');
    expect(plan.filter((p) => p.kind === 'fill').length).toBeGreaterThan(0);
    expect(plan.some((p) => p.kind === 'hatch')).toBe(false);
    for (const p of plan) if (p.kind === 'fill') expect(p.color).toBe(KEY_PLAN_FILL);
    expect(textsOf(f, id, 'písmeno stěny').sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    const stamp = [...textsOf(f, id, 'číslo místnosti'), ...textsOf(f, id, 'razítko místnosti')];
    expect(stamp).toContain('Místnost');
    expect(stamp.some((t) => t.includes('m²'))).toBe(true);
  });

  it('fronta PR1210-1 / 2: písmena půdorysu a nadpisy pohledů z jednoho zdroje (příčka: dvě strany a čelo)', () => {
    const { f, id, roomId, partition } = roomWithPartition();
    const room = f.model.rooms[roomId];
    if (!room) throw new Error('místnost');
    const panels = elevationPanels(f.model, room, null, 25).filter((p) => p.place === 'wall');
    const titles = textsOf(f, id, 'nadpis pohledu').filter((t) => t.startsWith('Pohled '));
    expect(textsOf(f, id, 'písmeno stěny').sort()).toEqual(titles.map((t) => t.slice(7)).sort());
    expect(panels.filter((p) => p.wallId === partition)).toHaveLength(3);
    for (const p of panels) expect(p.planMark).toBeDefined();
    // Čelo příčky (volný konec v místnosti): písmeno pod koncem příčky, strany vlevo a vpravo od ní.
    const marks = prims(f, id, 'písmeno stěny').flatMap((p) => (p.kind === 'text' ? [p] : []));
    const ofPartition = panels.filter((p) => p.wallId === partition).map((p) => p.mark);
    const pts = marks.filter((m) => ofPartition.includes(m.text)).map((m) => m.at);
    const ys = pts.map((q) => q.y).sort((a, b) => a - b);
    expect((ys[1] as number) - (ys[0] as number)).toBeGreaterThan(100);
  });

  it('fronta PR1210-1 / 3: výkres jedné stěny má půdorys celé místnosti se všemi písmeny', () => {
    const { f, roomId, partition } = roomWithPartition();
    const room = f.model.rooms[roomId];
    if (!room) throw new Error('místnost');
    const side = elevationPanels(f.model, room, null, 25).find((p) => p.wallId === partition)?.side;
    const [one] = f.run('roomElevation.create', { roomId, wallId: partition, side });
    expect(textsOf(f, one as string, 'písmeno stěny')).toHaveLength(8);
  });

  it('základy 11, 30: výplň stěn je vlastní výchozí grafika (patro 1) – funkce grafiky řekne proč', () => {
    const { f, id, roomId } = roomWithPartition();
    const e = f.model.roomElevations[id];
    const room = f.model.rooms[roomId];
    if (!e || !room) throw new Error('výkres');
    const why = resolveGraphics(f.model.display, e, {
      ...annotationFacts(e.id, 'drawing-2d'),
      ownDefault: { fillColor: KEY_PLAN_FILL },
      ownDefaultSource: 'orientační půdorys',
    }).why.fillColor;
    expect(why?.level).toBe(1);
    expect(elevationLook(f.model, e, room).keyPlan.fillColor).toBe(KEY_PLAN_FILL);
  });
});
