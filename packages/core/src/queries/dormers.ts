// Dotaz na vikýře (prvky stavby 15): nastavení, díly po klíčích, zámky, okna v čele a spočítané výšky –
// AI vidí stejné hodnoty jako info box (základ 6, 15).
import { composePlan, type ComposePlan } from '../commands/dormer/compose-plan.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { dormerElements, dormerHoles } from '../dormer/generate.ts';
import { dormerEaveInfo } from '../dormer/eave.ts';
import { dormerCeiling, flatCeiling, flatCeilingWarning } from '../dormer/ceiling-part.ts';
import { dormerGeometry, wallTypeThickness } from '../dormer/geometry.ts';
import { dormerTypeUsage } from '../dormer/dormer-type.ts';
import { dormerGaps } from '../dormer/knee-gap.ts';
import type { Dormer } from '../dormer/types.ts';
import { connectionsOf } from '../wall/queries.ts';
import { findRoof } from '../roof/queries.ts';
import { defineQuery } from './types.ts';

const r = (v: number) => Math.round(v);

function eaveOf(m: Model, d: Dormer, elevation: number) {
  const e = dormerEaveInfo(m, d);
  return e && { top: r(e.top - elevation), bottom: r(e.bottom - elevation), min: e.min, warning: e.warning };
}

/** Rovný podhled: spočítaný tvar a meze výšky; `on` = je zapnutý, světlé výšky od podlahy místnosti. */
function ceilingOf(m: Model, d: Dormer) {
  const c = flatCeiling(m, d);
  return (
    c && {
      on: d.settings.flatCeiling,
      clearHeight: r(c.bottom - c.floor),
      min: c.min,
      max: c.max,
      depth: Math.floor(c.depth),
      face: r(c.face),
      warning: d.settings.flatCeiling ? flatCeilingWarning(m, d) : null,
    }
  );
}

export const dormerList = defineQuery<{ dormerId?: string; roofId?: string }, unknown>({
  name: 'dormer.list',
  label: 'Vikýře',
  description:
    'Vikýře: id, hlavní střecha roofId, okapová hrana edge, poloha along, stav, nastavení (šířka, výška čela, ' +
    'odstup od okapu, sklon, přesahy, typy), díly parts (klíč → id: front, cheekA, cheekB, roof, hole, ceiling), ' +
    'zamčené díly locked, smazané removed, okna v čele windowIds, napojení rohů čela s bočnicemi ' +
    'cornerIds, otvory přerušení nadezdívky pod čelem kneeGapIds a výšky nad podlažím hlavní střechy (mm): ' +
    'frontBase (spodek čela na horním líci hlavní střechy), frontTop (spodní líc krokví vikýře nad čelem), ' +
    'depth (hloubka vikýře od líce čela k úžlabí), slope = skutečný sklon střechy vikýře (°, na hřeben ' +
    'spočítaný), eave = dutý bedněný okap (top horní hrana čela, bottom spodek podhledu nad podlažím, min nejmenší ' +
    'výška čela, warning upozornění na okno v čele; null = okap není dutý), ceiling = rovný podhled (on zapnutý, clearHeight světlá výška, min a max ' +
    'možná světlá výška, depth hloubka od vnitřního líce čela, face výška čela vzadu, 0 = došel k šikmině, warning). error = proč díly nejdou spočítat.',
  group: 'Střecha',
  params: S.object({ dormerId: S.id, roofId: S.id }, []),
  run: (m: Model, p) =>
    Object.values(m.dormers ?? {})
      .filter((d) => (!p.dormerId || d.id === p.dormerId) && (!p.roofId || d.roofId === p.roofId))
      .map((d) => {
        const own = dormerCeiling(m, d.id);
        const parts = [...dormerElements(m, d.id), ...dormerHoles(m, d.id), ...(own ? [own] : [])];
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
                slope: Math.round(g.slope * 10) / 10,
                eave: eaveOf(m, d, g.elevation),
                ceiling: ceilingOf(m, d),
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
          cornerIds: front ? connectionsOf(m, front).map((c) => c.id) : [],
          kneeGapIds: dormerGaps(m, d.id).map((o) => o.id),
          ...sizes,
        };
      }),
});

export const dormerComposePlan = defineQuery<{ elementId: string }, ComposePlan>({
  name: 'dormer.composePlan',
  label: 'Odchylky dílů od vikýře',
  description:
    'Co by udělalo dormer.compose s confirm: true pro díl elementId odpojeného vikýře; nic nemění. state: ready = díly ' +
    'sedí, confirm = ukaž odchylky uživateli a počkej na souhlas, blocked = složit nejde, důvod v problem. aligned = ' +
    'díly, které se srovnají podle vikýře, manual = díly, které zůstanou ruční, jak jsou. diffs: name míra, now dnes, ' +
    'after podle vikýře, diff rozdíl, unit mm nebo °. lost = co by se ztratilo (prázdné = nic), changes = výměry ve výkazech, které se ' +
    'změní (now před, after po).',
  group: 'Střecha',
  params: S.object({ elementId: S.id }, ['elementId']),
  run: (m, p) => composePlan(m, p.elementId),
});

const wallInfo = (m: Model, id: string) => ({
  id,
  name: m.wallTypes[id]?.name ?? '?',
  thickness: wallTypeThickness(m, id),
});

export const dormerTypeList = defineQuery<{ typeId?: string }, unknown>({
  name: 'dormerType.list',
  label: 'Typy vikýřů',
  description:
    'Typy vikýřů: id, název, značka, tvar kind (shed = pultový), typ stěny čela frontWallType a bočnic ' +
    'cheekWallType (id, název, tloušťka mm), typ střechy vikýře roofTypeId (null = jako hlavní střecha) ' +
    'popis do výpisu description (null = název) a počet vikýřů used. Prázdný seznam = výchozí typ se zkopíruje s prvním vikýřem.',
  group: 'Střecha',
  params: S.object({ typeId: S.id }, []),
  run: (m: Model, p) =>
    Object.values(m.dormerTypes ?? {})
      .filter((t) => !p.typeId || t.id === p.typeId)
      .map((t) => ({
        id: t.id,
        name: t.name,
        mark: t.mark,
        kind: t.kind,
        frontWallType: wallInfo(m, t.frontWallTypeId),
        cheekWallType: wallInfo(m, t.cheekWallTypeId),
        roofTypeId: t.roofTypeId,
        description: t.description ?? null,
        used: dormerTypeUsage(m, t.id),
      })),
});
