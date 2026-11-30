// Dotaz na vikýře (prvky stavby 15): nastavení, díly po klíčích, zámky, okna v čele a spočítané výšky –
// AI vidí stejné hodnoty jako info box (základ 6, 15).
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { dormerElements, dormerHoles } from '../dormer/generate.ts';
import { dormerGeometry } from '../dormer/geometry.ts';
import { findRoof } from '../roof/queries.ts';
import { defineQuery } from './types.ts';

const r = (v: number) => Math.round(v);

export const dormerList = defineQuery<{ dormerId?: string; roofId?: string }, unknown>({
  name: 'dormer.list',
  label: 'Vikýře',
  description:
    'Vikýře: id, hlavní střecha roofId, okapová hrana edge, poloha along, stav, nastavení (šířka, výška čela, ' +
    'odstup od okapu, sklon, přesahy, typy), díly parts (klíč → id: front, cheekA, cheekB, roof, hole), ' +
    'zamčené díly locked, smazané removed, okna v čele windowIds a výšky nad podlažím hlavní střechy (mm): ' +
    'frontBase (spodek čela na horním líci hlavní střechy), frontTop (spodní líc krokví vikýře nad čelem), ' +
    'depth (hloubka vikýře od líce čela k úžlabí). error = proč díly nejdou spočítat.',
  group: 'Střecha',
  params: S.object({ dormerId: S.id, roofId: S.id }, []),
  run: (m: Model, p) =>
    Object.values(m.dormers ?? {})
      .filter((d) => (!p.dormerId || d.id === p.dormerId) && (!p.roofId || d.roofId === p.roofId))
      .map((d) => {
        const parts = [...dormerElements(m, d.id), ...dormerHoles(m, d.id)];
        const byKey = Object.fromEntries(parts.map((x) => [x.generator?.key ?? x.id, x.id]));
        const front = byKey['front'];
        const roof = findRoof(m, d.roofId);
        const g = roof ? dormerGeometry(m, roof, d) : 'Hlavní střecha neexistuje';
        const sizes =
          typeof g === 'string'
            ? { error: g }
            : {
                frontBase: r(g.zf - g.elevation),
                frontTop: r(g.refZ - g.elevation),
                depth: r(g.vHole - g.vf),
              };
        return {
          id: d.id,
          roofId: d.roofId,
          edge: d.edge,
          along: d.along,
          status: d.status,
          settings: d.settings,
          parts: byKey,
          locked: parts.filter((x) => x.generator?.locked).map((x) => x.generator?.key),
          removed: d.removed,
          windowIds: Object.values(m.openings)
            .filter((o) => o.hostId === front)
            .map((o) => o.id),
          ...sizes,
        };
      }),
});
