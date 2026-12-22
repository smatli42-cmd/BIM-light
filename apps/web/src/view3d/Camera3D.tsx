// Kamera 3D pohledu v liště (3D pohled na výkrese, bod 1): Uložit pohled kamery, hotové směry, uložit jako nový
// pohled a vrátit se na uloženou. Otáčení ani směr uloženou kameru nemění – tu mění jen uložení (view3d.setCamera).
import { DIRECTION_3D, DIRECTIONS_3D, type Direction3d, type View3d } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { BarMenu, type MenuItem } from '../ui/bottom/BarMenu.tsx';
import { IconButton } from '../ui/icons/Icon.tsx';
import { active3d, pick3d, view3d } from './state.ts';
import type { Viewer } from './viewer.ts';

/** Kamera okna jako parametry příkazu view3d.setCamera. */
const cameraParams = (viewer: Viewer) => {
  const { aspect, ...state } = viewer.rig.state();
  // Velmi úzké nebo široké okno: poměr stran v mezích příkazu.
  return { ...state, aspect: Math.min(5, Math.max(0.2, aspect)), projection: viewer.rig.projection };
};

/** Uloží pohledu kameru, jak je v okně; výkresy s pohledem se podle ní překreslí. */
export function saveCamera(s: Session, viewer: Viewer) {
  const v = active3d(s);
  if (!s.run('view3d.setCamera', { viewId: v.id, ...cameraParams(viewer) }).ok) return;
  view3d(s).projection = null;
  s.toast(`Kamera pohledu „${v.name}“ je uložená.`);
}

/** Kopie pohledu (vrstvy, řez, dočasný výběr…) s kamerou okna; okno na ni přejde. */
export function saveAsNewView(s: Session, viewer: Viewer) {
  const r = s.run('view3d.create', { fromViewId: active3d(s).id, camera: cameraParams(viewer) });
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return;
  pick3d(s, id);
  s.toast(`Nový 3D pohled „${active3d(s).name}“ – najdeš ho v Obsahu a v Organizátoru.`);
}

/** Natočí okno do hotového směru na celý obsah; z rohu vždy axonometrie – jen v okně, dokud se kamera neuloží. */
export function lookFrom(s: Session, viewer: Viewer, d: Direction3d) {
  if (viewer.walk.active) viewer.walk.stop();
  const corner = DIRECTION_3D[d].from.z > 0 && d !== 'top';
  const p = corner ? 'axonometric' : active3d(s).projection;
  view3d(s).projection = p;
  viewer.lookFrom(DIRECTION_3D[d].from, p);
  s.changed();
}

/** Okno zpět na uloženou kameru pohledu. */
function backToSaved(s: Session, viewer: Viewer) {
  const v = active3d(s);
  if (!v.camera) return;
  view3d(s).projection = null;
  viewer.restore(v.camera, v.projection);
  s.changed();
}

export function CameraControls({ s, viewer }: { s: Session; viewer: Viewer | null }) {
  const v = active3d(s);
  const directions: MenuItem[] = DIRECTIONS_3D.map((d) => ({
    label: DIRECTION_3D[d].label,
    testid: `view3d-from-${d}`,
    onPick: () => viewer && lookFrom(s, viewer, d),
  }));
  const saved: MenuItem[] = [
    {
      label: 'Zpět na uloženou kameru',
      testid: 'view3d-camera-restore',
      disabled: !v.camera,
      onPick: () => viewer && backToSaved(s, viewer),
    },
    {
      label: 'Uložit jako nový pohled',
      testid: 'view3d-camera-new',
      onPick: () => viewer && saveAsNewView(s, viewer),
    },
  ];
  const cabinets: MenuItem = {
    label: 'Skříně s otevřenými dvířky',
    testid: 'view3d-open-cabinets',
    checked: !!v.openCabinets,
    onPick: () => s.run('view3d.setOpenCabinets', { viewId: v.id, open: !v.openCabinets }),
  };
  return (
    <>
      <IconButton
        icon="camera"
        label="Uložit pohled kamery"
        description="Pohled si zapamatuje natočení a přiblížení; kresba na výkrese se podle něj překreslí."
        testid="view3d-save-camera"
        onClick={() => viewer && saveCamera(s, viewer)}
      />
      <BarMenu
        label="Směr"
        title="Hotové směry pohledu a uložená kamera"
        testid="view3d-camera"
        sections={[
          { title: 'Podívat se', items: directions },
          { title: 'Kamera', items: saved },
          { title: 'V pohledu i na výkrese', items: [cabinets] },
        ]}
      />
    </>
  );
}

type Camera = NonNullable<View3d['camera']>;

/** Liší se kamery jen převodem na jinou projekci (stejný cíl a směr)? */
function sameLook(a: Camera, b: Camera): boolean {
  const dir = (c: Camera) => {
    const [x, y, z] = [c.position.x - c.target.x, c.position.y - c.target.y, c.position.z - c.target.z];
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l, c.target.x / 1e6, c.target.y / 1e6, c.target.z / 1e6];
  };
  const [p, q] = [dir(a), dir(b)];
  return p.every((x, i) => Math.abs(x - (q[i] as number)) < 1e-6);
}

/**
 * Otevření pohledu obnoví uloženou kameru (bez ní přiblíží vše); Zobrazit výběr / vše přiblíží obsah. Změní-li uloženou
 * kameru příkaz (AI, Zpět), okno ji převezme; samotné přepnutí projekce natočení okna nemění.
 */
export function useSavedCamera(s: Session, viewer: Viewer | null) {
  const st = view3d(s);
  const v = active3d(s);
  const shown = useRef<View3d>(v);
  useEffect(() => {
    viewer?.open((!st.fitAll && v.camera) || null, v.projection);
  }, [viewer, st.fit]);
  useEffect(() => {
    const old = shown.current;
    shown.current = v;
    if (!viewer || !v.camera || old.id !== v.id || old.camera === v.camera) return;
    if (old.camera && old.projection !== v.projection && sameLook(old.camera, v.camera)) return;
    st.projection = null;
    viewer.restore(v.camera, v.projection);
  }, [viewer, v]);
}
