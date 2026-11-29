// Dotaz pro AI na vazbu vršku stěn k deskám (desky D4): ke které desce je vršek připojený a která deska
// je nad stěnou (kam by ji připojil wall.attachTop bez slabId).
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { slabAboveWall } from '../wall-height/attach.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallTopChoices } from '../wall-height/top-choices.ts';
import { fail } from '../commands/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

function row(m: Model, w: Wall) {
  const top = w.height.top;
  const h = wallHeight(m, w);
  return {
    wallId: w.id,
    attachedSlabId: top.kind === 'slab' ? top.slabId : null,
    offset: top.kind === 'slab' ? top.offset : null,
    slabAboveId: slabAboveWall(m, w)?.id ?? null,
    top: r1(h.top),
    wallHeight: r1(h.height),
  };
}

export const wallTopSlab = defineQuery<{ storeyId?: string; wallIds?: string[] }, unknown>({
  name: 'wall.topSlab',
  label: 'Vršek stěn k deskám',
  description:
    'Pro každou stěnu: deska, ke které je připojený vršek (attachedSlabId, offset; null = bez vazby), deska ' +
    'nad stěnou (slabAboveId – kam ji připojí wall.attachTop bez slabId), vršek nad ±0 a výška stěny (mm). ' +
    'Volitelně jen podlaží nebo vybrané stěny.',
  group: 'Stěna',
  params: S.object({ storeyId: S.id, wallIds: { type: 'array', items: S.id } }, []),
  run: (m, p) =>
    allWalls(m)
      .filter((w) => (!p.storeyId || w.storeyId === p.storeyId) && (!p.wallIds || p.wallIds.includes(w.id)))
      .map((w) => row(m, w)),
});

export const wallTopChoicesQuery = defineQuery<
  { wallIds?: string[]; storeyId?: string; baseOffset?: number },
  unknown
>({
  name: 'wall.topChoices',
  label: 'Volby vršku stěny',
  description:
    'Volby seznamu „Vršek“ (stejné jako info box a panel nástroje Stěna): kind height = Nepřipojeno (pevná ' +
    'výška), storey = úroveň podlaží (název podlaží v label, storeyId, storeys = N pro wall.setHeight top ' +
    '{kind storey, storeys, offset}) – jen podlaží nad spodkem stěny, slab = K desce (slabId desky nad stěnou, ' +
    'wall.attachTop), roof = Ke střeše (roofId střechy nad stěnou, wall.attachRoof). S wallIds pro vybrané ' +
    'stěny (K desce / Ke střeše jen když nad nimi deska / střecha je), jinak pro novou stěnu v podlaží ' +
    'storeyId se spodkem baseOffset (pak wall.create top / attachTop).',
  group: 'Stěna',
  params: S.object(
    { wallIds: { type: 'array', items: S.id }, storeyId: S.id, baseOffset: S.number('mm') },
    [],
  ),
  run(m, p) {
    const walls = (p.wallIds ?? [])
      .map((id) => m.elements[id])
      .filter((e): e is Wall => e?.category === 'wall');
    const first = walls[0];
    if (first) return wallTopChoices(m, first.height, walls);
    const storeyId = p.storeyId ?? fail('invalid', 'Zadej wallIds, nebo storeyId nové stěny');
    if (!m.storeys[storeyId]) fail('not-found', `Podlaží ${storeyId} neexistuje`);
    const top = { kind: 'height', value: 1 } as const;
    return wallTopChoices(m, { baseStoreyId: storeyId, baseOffset: p.baseOffset ?? 0, top });
  },
});
