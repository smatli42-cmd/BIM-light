// Řez ve 3D (jako Řez v Arditu): rovina ořízne model, zůstane část ve směru pohledu, řezné plochy se
// nevyplňují. Ruční rovina – svislá podle pohledu (přes střed obsahu, kolmo na směr kamery), nebo
// vodorovná 1,2 m nad aktivním podlažím (půdorysný řez) – nebo rovina řezu projektu (Řez A, Řez B…,
// příkaz view3d.cutBySection; kamera se natočí kolmo na řez jako Revit „Orient to View“). Úchyt roviny
// se táhne. Volba druhu roviny je vidět jen při zapnutém řezu (méně místa v liště, připomínka 2026-11-30).
import { cuttableSections, view3dCutSectionId, type CutPlane3d } from '@bim-light/core';
import { Vector3 } from 'three';
import type { Session } from '../session/session.ts';
import { active3d } from './state.ts';
import type { Viewer } from './viewer.ts';

/** Výška vodorovného řezu nad podlažím (mm) – jako rovina řezu půdorysu. */
const PLAN_CUT = 1200;

type CutKind = 'none' | 'vertical' | 'horizontal';
/** Hodnota rozbalovače: druh ruční roviny, nebo `section:<id>` = rovina řezu projektu. */
const SECTION = 'section:';

const kindOf = (p: CutPlane3d | null): CutKind =>
  !p ? 'none' : Math.abs(p.normal.z) > 0.99 ? 'horizontal' : 'vertical';

/** Rovina řezu daného druhu pro aktuální pohled kamery a obsah scény. */
export function cutPlaneFor(s: Session, viewer: Viewer, kind: CutKind): CutPlane3d | null {
  if (kind === 'none') return null;
  // Střed stavby, ne terénu: jinak by svislá rovina dům minula.
  const b = viewer.houseBounds();
  const c = b.isEmpty() ? new Vector3() : b.getCenter(new Vector3());
  const mm = (v: number) => Math.round(v * 1000);
  if (kind === 'horizontal') {
    const floor = s.model.storeys[s.storeyId]?.elevation ?? 0;
    return { origin: { x: mm(c.x), y: mm(c.y), z: floor + PLAN_CUT }, normal: { x: 0, y: 0, z: -1 } };
  }
  const d = viewer.rig.horizontalDir();
  const r = (v: number) => Math.round(v * 1e6) / 1e6;
  return { origin: { x: mm(c.x), y: mm(c.y), z: mm(c.z) }, normal: { x: r(d.x), y: r(d.y), z: 0 } };
}

/** Řez projektu jako rovina 3D řezu; kamera se natočí do směru pohledu řezu. */
function cutBySection(s: Session, viewer: Viewer | null, viewId: string, sectionId: string) {
  const r = s.run('view3d.cutBySection', { viewId, sectionId });
  const n = s.model.views3d[viewId]?.cutPlane?.normal;
  if (r.ok && n && viewer) viewer.rig.lookAlong(new Vector3(n.x, n.y, 0));
}

export function CutControls({ s, viewer }: { s: Session; viewer: Viewer | null }) {
  const v = active3d(s);
  const kind = kindOf(v.cutPlane);
  const sectionId = view3dCutSectionId(s.model, v);
  const sections = cuttableSections(s.model);
  const set = (k: CutKind) => {
    if (!viewer) return;
    s.run('view3d.setCutPlane', { viewId: v.id, plane: cutPlaneFor(s, viewer, k) });
  };
  const pick = (value: string) =>
    value.startsWith(SECTION)
      ? cutBySection(s, viewer, v.id, value.slice(SECTION.length))
      : set(value as CutKind);
  return (
    <>
      <button
        class={kind === 'none' ? 'tb3-text' : 'tb3-text active'}
        data-testid="view3d-cut"
        aria-pressed={kind !== 'none'}
        title="Řez ve 3D – rovina ořízne model, zůstane část ve směru pohledu; úchytem se posouvá"
        onClick={() => set(kind === 'none' ? 'vertical' : 'none')}
      >
        Řez
      </button>
      {kind !== 'none' && (
        <select
          data-testid="view3d-cut-kind"
          title="Rovina řezu ve 3D: ruční, nebo řez projektu (Řez A, Řez B…)"
          value={sectionId ? SECTION + sectionId : kind}
          onChange={(e) => pick(e.currentTarget.value)}
        >
          <option value="vertical">Svislý podle pohledu</option>
          <option value="horizontal">Vodorovný (nad podlažím)</option>
          {sections.map((x) => (
            <option key={x.id} value={SECTION + x.id}>
              {x.name}
            </option>
          ))}
        </select>
      )}
    </>
  );
}
