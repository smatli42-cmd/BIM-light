// Založit výkres z toho, co ukazuje aktivní okno (návrhy 12-30, A1): okno exportu do PDF ho nabídne projektu bez
// výkresu. Umístění i formát dělá příkaz organizer.placeViews (jako AI a Organizátor); celé je to jeden krok Zpět.
import type { Camera3d, Id } from '@bim-light/core';
import { active3d, view3d } from '../view3d/state.ts';
import type { Session } from './session.ts';
import { currentTab } from './tabs.ts';

type SourceKind = 'view' | 'storey' | 'section' | 'roomElevation' | 'schedule' | 'view3d';
export interface WindowSource {
  readonly kind: SourceKind;
  readonly id: Id;
  /** „s tímto půdorysem“, „s tímto řezem“… */
  readonly label: string;
}

const in3D = (s: Session): boolean => view3d(s).open && (view3d(s).focused || view3d(s).solo);

/** Co jde z aktivního okna dát na výkres; null = okno ukazuje něco jiného (editor, základ). */
export function windowSource(s: Session): WindowSource | null {
  if (in3D(s)) return { kind: 'view3d', id: active3d(s).id, label: 's tímto 3D pohledem' };
  const w = s.windows[s.active];
  if (!w) return null;
  const { kind, id } = currentTab(s, w);
  if (kind === 'section') {
    const elevation = s.model.sections[id]?.kind === 'elevation';
    return { kind, id, label: elevation ? 's tímto pohledem' : 's tímto řezem' };
  }
  if (kind === 'roomElevation') return { kind, id, label: 's tímto výkresem místnosti' };
  if (kind === 'schedule') return { kind, id, label: 's tímto výkazem' };
  if (kind === 'site') return { kind: 'view', id, label: 's touto situací' };
  const v = kind === 'plan' ? s.model.views[id] : undefined;
  if (!v) return null;
  const label = 's tímto půdorysem';
  // Pracovní okno se na výkres uloží jako pohled podlaží.
  return v.saved ? { kind: 'view', id, label } : { kind: 'storey', id: v.storeyId, label };
}

/** Stejný záběr do 1 mm; poměr stran se nepočítá, ten mění už velikost okna. */
function sameCamera(a: Camera3d, b: Camera3d): boolean {
  const values = ({ position: p, target: t, focalLength, height }: Camera3d) => [
    ...[p.x, p.y, p.z, t.x, t.y, t.z],
    ...[focalLength, height],
  ];
  const other = values(b);
  return values(a).every((v, i) => Math.abs(v - (other[i] ?? NaN)) < 1);
}

/**
 * 3D pohled na výkrese kreslí uloženou kameru. Aby na něm bylo to, co je v okně: pohledu bez kamery se uloží kamera
 * okna, natočené okno se uloží jako nový pohled a uložená kamera zůstane, jak byla.
 */
function keepCamera(s: Session, viewId: Id): Id {
  const now = view3d(s).camera?.();
  if (!now) return viewId;
  const saved = s.model.views3d[viewId]?.camera;
  if (!saved) {
    s.run('view3d.setCamera', { viewId, ...now });
    return viewId;
  }
  if (sameCamera(saved, now) && s.model.views3d[viewId]?.projection === now.projection) return viewId;
  const r = s.run('view3d.create', { fromViewId: viewId, camera: now });
  return (r.ok && r.created[0]) || viewId;
}

/** Založí výkres s kresbou aktivního okna; vrátí jeho id. */
export function sheetFromWindow(s: Session): Id | null {
  const from = windowSource(s);
  if (!from) return null;
  const mark = s.editor.mark();
  const id = from.kind === 'view3d' ? keepCamera(s, from.id) : from.id;
  const r = s.run('organizer.placeViews', { sources: [{ kind: from.kind, id }] });
  if (!r.ok) {
    s.editor.rollback(mark);
    s.changed();
    return null;
  }
  s.editor.squash(mark, 'Založit výkres');
  s.changed();
  return r.created[0] ?? null;
}
