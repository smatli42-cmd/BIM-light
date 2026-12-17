// Akce záhlaví editoru skříně: 3D projektu (i s otevřenými dvířky), Legenda dílců, Výkres atypu. Sdílí je
// dnešní záhlaví i záhlaví R7 (CabinetEditorHead.tsx).
import { cabinetLegendDef, type Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { open3DView, view3d } from '../../view3d/state.ts';
import { openSchedule, openSection } from '../../session/section-windows.ts';

/** 3D pohled projektu; open = skříně s otevřenými dvířky (návrat tlačítkem 3D). */
export function show3d(s: Session, open: boolean) {
  const v = Object.keys(s.model.views3d)[0];
  view3d(s).openCabinets = open;
  if (v) open3DView(s, v);
  s.changed();
}

/** Legenda dílců je jedna na projekt: existující se otevře, jinak se založí (schedule.create, jako AI). */
export function openLegend(s: Session) {
  const def = cabinetLegendDef();
  const old = Object.values(s.model.schedules).find((x) => x.source === def.source && x.name === def.name);
  const r = old ? null : s.run('schedule.create', def);
  const id = old?.id ?? (r?.ok ? r.created[0] : undefined);
  if (id) openSchedule(s, id);
}

/** Výkres atypu (N2a): založí pohledy (jednou) a otevře pohled A; chybějící doplní. */
export function openAtyp(s: Session, c: Cabinet) {
  const r = s.run('cabinet.createDrawingViews', { cabinetId: c.id });
  const id = s.model.cabinets[c.id]?.drawing?.frontId;
  if (r.ok && id) {
    s.toast(`Výkres atypu ${c.mark}: půdorys, pohled A, řez B a legenda jsou ve složce Atypy`);
    openSection(s, id);
  }
}
