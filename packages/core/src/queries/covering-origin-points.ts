// Dotaz na počátek spárořezu jedné plochy a body, kam ho přichytit (krok B připomínek 2026-12-07): AI
// tak řekne „spárořez od osy okna a od hrany soklu“ stejně jako myš ve výkresu obkladu – vybere hodnoty
// z `snaps` a zavolá covering.setOrigin s `at`.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { bounds } from '../covering/tiling.ts';
import { FACE_SIDES, faceKey, type FaceSide } from '../covering/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { originSnaps } from '../room-elevation/origin-snaps.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

interface Params {
  roomId: string;
  place: 'floor' | 'ceiling' | 'wall';
  wallId?: string;
  side?: FaceSide;
}

const bnd = (b: { u0: number; v0: number; u1: number; v1: number }) => ({
  u0: r1(b.u0),
  v0: r1(b.v0),
  u1: r1(b.u1),
  v1: r1(b.v1),
});

export const coveringOriginPoints = defineQuery<Params, unknown>({
  name: 'covering.originPoints',
  label: 'Počátek spárořezu',
  description:
    'Počátek spárořezu jedné plochy (podlaha, strop, nebo líc stěny wallId + side) po úsecích líce: ' +
    'align (corner = počátek je roh dlaždice, center = střed dlaždice, axis = osa spáry), anchor = bod ' +
    'zarovnání, origin = počátek, cross = křížení spár nejblíž počátku (křížek ve výkresu, roh dlaždice v ose ' +
    'spáry), offset = uložený posun, box = rozsah plochy (u po líci, v výška nad ' +
    'čistou podlahou; podlaha x, y půdorysu) a snaps = body k přichycení po osách (u: roh stěny, střed ' +
    'stěny, osa / hrana otvoru, hrana plochy; v: podlaha, strop, střed výšky, parapet, nadpraží, hrana ' +
    'zóny, hrana plochy). Každá oddělená část ' +
    'líce (zóna, kus oddělený otvorem nebo plochou) má vlastní záznam s part a bounds (obálka části), ' +
    'plocha přes zóny (covering.addRegion) navíc region. Posun: ' +
    'covering.setOrigin s at = {x: hodnota u, y: hodnota v} (a region, part) – na ten bod přijde cross.',
  group: 'Povrchy',
  params: S.object(
    {
      roomId: S.id,
      place: S.enumOf(['floor', 'ceiling', 'wall'], 'podlaha, strop, líc stěny'),
      wallId: S.id,
      side: S.enumOf(FACE_SIDES, 'strana stěny'),
    },
    ['roomId', 'place'],
  ),
  run(m, p) {
    const room = m.rooms[p.roomId] ?? fail('not-found', `Místnost ${p.roomId} neexistuje`);
    if (p.place === 'wall' && (!p.wallId || !p.side)) fail('invalid-params', 'U stěny chybí wallId a side');
    const face = p.place === 'wall' ? faceKey(p.wallId as string, p.side as FaceSide) : null;
    const panels = elevationPanels(m, room, face, 1).filter(
      (x) => x.place === p.place && (!face || (x.wallId === p.wallId && x.side === p.side)),
    );
    return panels.flatMap((panel) =>
      panel.tilings
        // Jeden záznam na klíč = část líce nebo plochy (rozhodnutí uživatele 2026-12-07 / 2).
        .filter((t, i, all) => t.originKey && all.findIndex((x) => x.originKey === t.originKey) === i)
        .map((t) => {
          const s = originSnaps(room, panel);
          const label = (l: { value: number; label: string }) => ({ value: r1(l.value), label: l.label });
          return {
            key: t.originKey,
            ...(t.surface.region && { region: t.surface.region }),
            ...(t.part && { part: t.part, bounds: bnd(bounds(t.polygons)) }),
            typeId: t.type.id,
            align: t.tile.align,
            anchor: pt(t.layout.anchor),
            origin: pt(t.layout.origin),
            cross: pt(t.layout.cross),
            offset: pt(t.offset),
            box: bnd(panel.box),
            snaps: { u: s.u.map(label), v: s.v.map(label) },
          };
        }),
    );
  },
});
