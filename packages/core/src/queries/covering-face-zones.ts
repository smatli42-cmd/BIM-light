// Dotaz na zóny jednoho líce stěny (návrh pohled-steny-edit, prvky stavby 9): pásy zón s typem a výškami,
// zda má stěna vlastní zóny, a pro každou hranici rozsah a doporučené výšky (celé řady dlaždic, nadpraží,
// parapety, výšky jiných stěn) – AI tak nastaví „obklad do celých řad“ stejně jako přichycení myší.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { FACE_SIDES, type FaceSide } from '../covering/types.ts';
import { regionOriginKey, regionSpan, regionsFor } from '../covering/regions.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import { hasOverride, zoneBands, zonesFor } from '../covering/zones.ts';
import { faceZoneBoundaries } from '../room-elevation/zone-snaps.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export const coveringFaceZones = defineQuery<{ roomId: string; wallId: string; side: FaceSide }, unknown>({
  name: 'covering.faceZones',
  label: 'Zóny stěny',
  description:
    'Výškové zóny jednoho líce stěny v místnosti: own = stěna má vlastní zóny (jinak bere zóny místnosti), ' +
    'zones = platné zóny (index odspodu od 0, typeId, top v mm, null = ke stropu), bands = pásy na líci ' +
    '(index, typeName, v0, v1 v mm nad čistou podlahou), boundaries = hranice zón (index zóny, top, min, ' +
    'max a snaps = doporučené výšky: row = horní hrana celé řady dlaždic, head = nadpraží, sill = parapet, ' +
    'zone = výška zón jiné stěny), length = délka líce (mm), regions = plochy přes zóny (id, typeId, u0–u1 ' +
    'po líci, v0–v1 nad podlahou, bind = navázání svislých hran na start / end líce, originKey = klíč ' +
    'počátku spárořezu). Úpravy: covering.setZone / splitZone / removeZone, plochy covering.addRegion / ' +
    'updateRegion / removeRegion.',
  group: 'Povrchy',
  params: S.object({ roomId: S.id, wallId: S.id, side: S.enumOf(FACE_SIDES, 'strana stěny') }, [
    'roomId',
    'wallId',
    'side',
  ]),
  run(m, p) {
    const room = m.rooms[p.roomId] ?? fail('not-found', `Místnost ${p.roomId} neexistuje`);
    const panels = elevationPanels(m, room, `${p.wallId}:${p.side}`, 1);
    if (!panels.length) fail('not-found', `Stěna ${p.wallId} (${p.side}) místnost neohraničuje`);
    const top = Math.max(...panels.map((x) => x.box.v1));
    const zones = zonesFor(room, p.wallId, p.side);
    const lengths = new Map(
      roomSurfaces(m, room)
        .filter((x) => x.place === 'wall' && x.wallId === p.wallId && x.side === p.side)
        .map((x) => [x.run ?? 0, x.faceLength ?? 0]),
    );
    const name = (id: string | null) => (id ? (m.coveringTypes[id]?.name ?? null) : null);
    return {
      own: hasOverride(room, p.wallId, p.side),
      height: r1(top),
      zones,
      bands: zoneBands(zones, top).map((b) => ({
        index: b.index,
        typeId: b.typeId,
        typeName: name(b.typeId),
        v0: r1(b.v0),
        v1: r1(b.v1),
      })),
      length: r1(lengths.get(0) ?? 0),
      regions: regionsFor(room, p.wallId, p.side).map((r) => {
        const span = regionSpan(r, lengths.get(r.run ?? 0) ?? 0, top);
        return {
          id: r.id,
          typeId: r.typeId,
          typeName: name(r.typeId),
          ...(r.run && { run: r.run }),
          ...(span
            ? { u0: r1(span.u0), u1: r1(span.u1), v0: r1(span.v0), v1: r1(span.v1) }
            : { outside: true }),
          bind: { u0: r.u0.from, u1: r.u1.from },
          originKey: regionOriginKey(p.wallId, p.side, r.id),
        };
      }),
      boundaries: faceZoneBoundaries(m, room, p.wallId, p.side).map((b) => ({
        ...b,
        snaps: b.snaps.map((s) => ({ ...s, v: r1(s.v) })),
      })),
    };
  },
});
