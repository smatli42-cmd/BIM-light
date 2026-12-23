// Revize 2026-12-24: info box s více vybranými prvky zapíše jen změněné pole a jen prvkům, kterým patří;
// jedna akce = jeden krok Zpět (základ 6). Komponenty bez hooků se projdou jako strom, pole se najde podle testid.
import { divisionAt, roomSurfaces, type Id, type Opening, type Wall } from '@bim-light/core';
import type { ComponentChildren, VNode } from 'preact';
import { describe, expect, it } from 'vitest';
import { canRedo } from '../../session/history.ts';
import { Session } from '../../session/session.ts';
import { WallHeightFields } from '../WallHeightFields.tsx';
import { WallRoofFields } from '../WallRoofFields.tsx';
import { selectParts } from '../room-elevation/part-actions.ts';
import { StairTypeHeader } from '../stair/StairTypeFields.tsx';
import { sampleSession } from '../../testing/section-driver.ts';
import { RegionPick } from './CoveringRegionPick.tsx';
import { StyleTab } from './SectionStyle.tsx';
import { WallCopingSection } from './WallCoping.tsx';
import { WindowInfo } from './WindowInfo.tsx';

type Props = Record<string, unknown> & { children?: ComponentChildren };
type Fn = (p: Props) => ComponentChildren;

/** Vlastnosti prvku s daným testid ve stromu komponent (komponenty bez hooků se rozbalí). */
function find(node: unknown, id: string): Props | undefined {
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = find(n, id);
      if (hit) return hit;
    }
    return undefined;
  }
  if (!node || typeof node !== 'object' || !('props' in node)) return undefined;
  const v = node as VNode<Props>;
  if (v.props['data-testid'] === id || v.props['testid'] === id) return v.props;
  const inside = find(v.props.children, id);
  if (inside || typeof v.type !== 'function') return inside;
  try {
    return find((v.type as Fn)(v.props), id);
  } catch {
    return undefined; // komponenta s hooky (Section, Input)
  }
}

const setNumber = (node: unknown, id: string, v: number) =>
  (find(node, id)!['onSet'] as (v: number) => void)(v);
const change = (node: unknown, id: string, value: string) =>
  (find(node, id)!['onChange'] as (e: unknown) => void)({ currentTarget: { value } });

function make(s: Session, name: string, params: unknown): Id[] {
  const r = s.run(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created as Id[];
}

const pt = (x: number, y: number) => ({ x, y });
const wallAt = (s: Session, y: number) =>
  make(s, 'wall.create', {
    storeyId: s.storeyId,
    typeId: Object.keys(s.model.wallTypes)[0],
    path: { kind: 'line', start: pt(0, y), end: pt(6000, y) },
  })[0]!;
const walls = (s: Session, ids: Id[]) => ids.map((id) => s.model.elements[id] as Wall);
/** Provede akci a ověří, že ji jeden krok Zpět vrátí celou. */
const oneUndo = (s: Session, run: () => void) => {
  const before = structuredClone(s.model.elements);
  const presets = Object.keys(s.model.sectionPresets);
  run();
  s.undo();
  expect(s.model.elements).toEqual(before);
  expect(Object.keys(s.model.sectionPresets)).toEqual(presets);
  s.redo();
  expect(canRedo(s)).toBe(false);
};

describe('revize 1224: víc vybraných prvků v info boxu', () => {
  it('základ 12: změna jednoho pole výšky nechá ostatním stěnám jejich vlastní výšku (RR-10)', () => {
    const s = new Session();
    const ids = [wallAt(s, 0), wallAt(s, 3000)];
    make(s, 'wall.setHeight', {
      wallIds: [ids[0]],
      height: { baseOffset: 0, top: { kind: 'height', value: 2500 } },
    });
    make(s, 'wall.setHeight', {
      wallIds: [ids[1]],
      height: { baseOffset: 100, top: { kind: 'height', value: 1200 } },
    });
    oneUndo(s, () => setNumber(WallHeightFields({ s, walls: walls(s, ids) }), 'h-base-offset', -50));
    const [a, b] = walls(s, ids);
    expect(a!.height).toMatchObject({ baseOffset: -50, top: { kind: 'height', value: 2500 } });
    expect(b!.height).toMatchObject({ baseOffset: -50, top: { kind: 'height', value: 1200 } });
    setNumber(WallHeightFields({ s, walls: walls(s, ids) }), 'h-top-value', 2000);
    expect(walls(s, ids).map((w) => w.height.top)).toEqual([
      { kind: 'height', value: 2000 },
      { kind: 'height', value: 2000 },
    ]);
  });

  it('střechy S3: odsazení od střechy nepřipojí stěnu, která ke střeše nejde (RR-11)', () => {
    const s = new Session();
    const ids = [wallAt(s, 0), wallAt(s, 3000)];
    const [roof] = make(s, 'roof.create', {
      storeyId: s.storeyId,
      typeId: Object.keys(s.model.roofTypes)[0],
      rect: { a: pt(-500, -500), b: pt(6500, 3500) },
    });
    make(s, 'wall.attachRoof', { wallIds: [ids[0]], roofId: roof, offset: 0 });
    setNumber(WallRoofFields({ s, walls: walls(s, ids) }), 'wall-roof-offset', 40);
    const [a, b] = walls(s, ids);
    expect(a!.roofAttach?.offset).toBe(40);
    expect(b!.roofAttach).toBeUndefined();
  });

  it('základ 6: typ okna ze smíšeného výběru nedostanou dveře (RR-12)', () => {
    const s = new Session();
    const wallId = wallAt(s, 0);
    const [win] = make(s, 'window.place', { wallId, template: 'okno-1k', offset: 1000 });
    const [door] = make(s, 'window.place', { wallId, template: 'dvere-1k', offset: 3500 });
    const doorType = s.model.openings[door!]!.fill?.typeId;
    const [other] = make(s, 'windowType.create', { template: 'okno-1k', name: 'jiné' });
    const ops = [win!, door!].map((id) => s.model.openings[id] as Opening);
    change(WindowInfo({ s, ops }), 'window-type-select', other!);
    expect(s.model.openings[win!]!.fill?.typeId).toBe(other);
    expect(s.model.openings[door!]!.fill?.typeId).toBe(doorType);
  });

  it('plochá střecha P2: přesah oplechování nepřidá oplechování stěně bez něj (RR-26)', () => {
    const s = new Session();
    const ids = [wallAt(s, 0), wallAt(s, 3000)];
    make(s, 'wall.setCoping', { wallIds: [ids[0]], coping: {} });
    setNumber(WallCopingSection({ s, walls: walls(s, ids) }), 'coping-outside', 55);
    const [a, b] = walls(s, ids);
    expect(a!.coping?.outside).toBe(55);
    expect(b!.coping).toBeUndefined();
  });

  it('základ 6: nový styl řezu z vybraného řezu je jeden krok Zpět (RR-21)', () => {
    const s = new Session();
    const [sectionId] = make(s, 'section.create', { points: [pt(0, 0), pt(5000, 0)], direction: 'left' });
    const sec = s.model.sections[sectionId!]!;
    const tab = StyleTab({
      s,
      presetId: null,
      values: { presetId: null, layerId: null, depth: 3000, farClip: null },
      onPick: (presetId) => s.run('section.update', { sectionId: sec.id, presetId }),
    });
    oneUndo(s, () => (find(tab, 'section-preset-new')!['onClick'] as () => void)());
    expect(s.model.sections[sec.id]!.presetId).toBeTruthy();
  });

  it('navrh-deleni-ploch: typ povrchu dostanou všechny vybrané díly, jedním krokem Zpět (RR-13)', () => {
    const s = sampleSession('deleni-steny');
    const face = Object.values(s.model.rooms)
      .flatMap((r) => roomSurfaces(s.model, r))
      .find((x) => x.place === 'wall' && x.wallId && x.side)!;
    const at = { roomId: face.roomId, wallId: face.wallId!, side: face.side! };
    const surface = `${at.wallId}:${at.side}`;
    make(s, 'covering.divideGrid', { roomId: at.roomId, surface, zone: 0, cols: 2, rows: 1 });
    const parts = () => divisionAt(s.model.rooms[at.roomId]!, surface).parts;
    const [a, b] = parts().slice(-2);
    selectParts(s, at, [a!.id, b!.id]);
    const typeId = 'cov-paint-white';
    const before = structuredClone(parts());
    const pick = find(RegionPick({ s, r: s.model.rooms[at.roomId]! }), 'covering-region-type')!;
    (pick['onSet'] as (v: string) => void)(typeId);
    expect(
      parts()
        .filter((x) => [a!.id, b!.id].includes(x.id))
        .map((x) => x.typeId),
    ).toEqual([typeId, typeId]);
    s.undo();
    expect(parts()).toEqual(before);
  });

  it('základ 6: nový typ schodiště z knihovny je jeden krok Zpět (RR-86)', () => {
    const s = new Session();
    make(s, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const at = { storeyId: s.storeyId, shape: 'straight', origin: pt(0, 0), width: 1000 };
    const [id] = make(s, 'stair.createPreset', at);
    const stair = () => s.model.stairs[id!]!;
    const before = [stair().typeId, Object.keys(s.model.stairTypes).length];
    const pick = (typeId: Id) => s.run('stair.update', { stairId: id, typeId });
    const node = StairTypeHeader({ s, t: s.model.stairTypes[stair().typeId]!, pick } as never);
    const lib = find(node, 'stair-type-new-lib')!;
    const from = (lib['items'] as [string][]).map((x) => x[0]).find(Boolean)!;
    (lib['on'] as (v: string) => void)(from);
    expect(stair().typeId).not.toBe(before[0]);
    s.undo();
    expect([stair().typeId, Object.keys(s.model.stairTypes).length]).toEqual(before);
  });
});
