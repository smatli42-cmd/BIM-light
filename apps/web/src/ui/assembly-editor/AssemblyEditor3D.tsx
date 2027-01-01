// 3D pohled editoru sestavy (A5d): všechny kusy a společné díly sestavy v prohlížeči jako editor skříně (vzhled
// podle aktivního 3D pohledu projektu, otáčení myší, klik vybere kus nebo společný díl, režim zobrazení a otevřená dvířka – připomínka uživatele
// 2026-12-19), Ctrl / Shift + klik přidá nebo ubere; vybrané kusy / díly zvýrazněné. Malé 3D v dlaždici je týž prohlížeč bez myši (Mini3D).
import {
  assemblyBelongings,
  orderedMembers,
  slotOf,
  assemblyPickIds,
  cabinetFrame,
  itemsOfAssembly,
  type FurnitureAssembly,
  type Id,
  type Item,
  type Model,
} from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { assemblyPicks, setAssemblyPick, toggleAssemblyPick } from '../../session/assembly-editor.ts';
import { pickSoft, softItem, softPiece } from '../../session/assembly-soft.ts';
import { placeClick } from '../../interaction/item-placer.ts';
import type { Session } from '../../session/session.ts';
import { Place3d } from '../cabinet-editor/Place3d.tsx';
import { useEditorViewer, useLook } from '../cabinet-editor/Editor3D.tsx';
import { setMainView } from '../cabinet-editor/main-view.ts';
import { frontAlong, Mini3D } from '../cabinet-editor/Mini3D.tsx';
import { cabinetSolids3d, itemSolids3d, worktopSolids3d } from '@bim-light/core/solids-3d';
import { editorWorktops } from './worktop-pics.tsx';
import { RenderMode } from '../../view3d/Toolbar3D.tsx';
import type { Viewer } from '../../view3d/viewer.ts';

/** Krátký klik (do 4 px, jinak otáčení) vybere kus nebo společný díl pod kurzorem, klik mimo výběr zruší;
 *  s Ctrl / Shift kus přidá nebo ubere (jako v kresbách). */
function usePickPiece(s: Session, a: FurnitureAssembly, viewer: Viewer | null) {
  const at = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent) =>
      void (at.current = e.button === 0 ? { x: e.clientX, y: e.clientY } : null),
    onPointerUp: (e: PointerEvent) => {
      const p = at.current;
      at.current = null;
      if (!p || !viewer || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 4) return;
      const ref = softPiece(s, a);
      if (ref && placeClick(s, ref.id)) return;
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const soft = softIds(s.model, a);
      const ids = new Set([
        ...assemblyPickIds(s.model, a),
        ...editorWorktops(s.model, a).map((d) => d.worktop.id),
        ...soft,
      ]);
      // Klik na spotřebič v přihrádce vybere jeho skříňku.
      const owner = (id: Id): Id => slotOf(s.model.items[id] ?? {})?.cabinetId ?? id;
      const hit = viewer
        .pickAll(e.clientX - r.left, e.clientY - r.top)
        .map(owner)
        .find((id) => ids.has(id));
      const it = hit && soft.includes(hit) ? s.model.items[hit] : undefined;
      if (it) pickSoft(s, a, it);
      else if (e.ctrlKey || e.shiftKey) toggleAssemblyPick(s, a.id, hit ?? null);
      else setAssemblyPick(s, a.id, hit ?? null);
    },
  };
}

/** Panely, sedáky, opěráky a díly sestavy */
const softIds = (m: Model, a: FurnitureAssembly): Id[] => itemsOfAssembly(m, a).map((it) => it.id);

/** Tělesa všech kusů a společných dílů s materiály; `open` = dvířka otevřená, zásuvky povysunuté. */
export function assemblySolids(model: Model, a: FurnitureAssembly, open = false) {
  const cabs = assemblyPickIds(model, a).flatMap((id) => model.cabinets?.[id] ?? []);
  const tops = editorWorktops(model, a).flatMap((d) => worktopSolids3d(model, d.worktop));
  // Čalounění, díly, spotřebiče v přihrádkách, dřez a varná deska i digestoř; každá věc jednou.
  const ids = new Set([...softIds(model, a), ...assemblyBelongings(model, a).map((it) => it.id)]);
  const soft = [...ids].flatMap((id) => itemSolids3d(model, model.items[id] as Item));
  return [...cabs.flatMap((c) => cabinetSolids3d(model, c, open)), ...tops, ...soft];
}

/** Osy sestavy pro kameru zepředu: podle prvního kusu. */
function axes(model: Model, a: FurnitureAssembly) {
  const first = model.cabinets?.[a.memberIds[0] ?? ''];
  return first ? cabinetFrame(model, first) : { ex: { x: 1, y: 0 }, ey: { x: 0, y: 1 } };
}

/** Malé 3D v dlaždici: tytéž tělesa s materiály jako velké. */
export function AssemblySmall3D({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const f = axes(s.model, a);
  const picked = softItem(s, a);
  const sel = picked ? [picked.id] : assemblyPicks(a.id);
  return (
    <Mini3D
      s={s}
      solids={() => assemblySolids(s.model, a)}
      id={a.id}
      ex={f.ex}
      ey={f.ey}
      sel={[...sel]}
      testid="asm-mini-3d"
    />
  );
}

export function AssemblyEditor3D(p: { s: Session; a: FurnitureAssembly; win: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { viewer, error } = useEditorViewer(ref);
  const [open, setOpen] = useState(false);
  const { s, a } = p;
  const model = s.model;
  const picked = softItem(s, a);
  const sel = picked ? [picked.id] : assemblyPicks(a.id);
  const ref3d = softPiece(s, a);
  const selKey = sel.join(' ');
  useLook(s, viewer);
  const pick = usePickPiece(s, a, viewer);
  useEffect(() => {
    if (!viewer) return;
    viewer.setSolids(assemblySolids(model, a, open));
    // Značka pro testy: klik do 3D má co trefit.
    ref.current?.setAttribute('data-solids', 'true');
  }, [viewer, model, a, open]);
  useEffect(() => void viewer?.setSelection([...sel]), [viewer, model, selKey, open]);
  const fit = () => {
    if (!viewer) return;
    const f = axes(s.model, a);
    frontAlong(viewer, f.ex, f.ey);
  };
  useEffect(() => {
    if (!viewer) return;
    const off = setMainView(p.win, { zoom: () => undefined, fit, percent: () => null });
    s.changed('cursor');
    return off;
  }, [viewer, p.win]);
  useEffect(fit, [viewer]);
  if (error) return <p class="hint">{error}</p>;
  return (
    <>
      <canvas
        ref={ref}
        class="cab-editor-main"
        data-testid="asm-stage-3d"
        {...pick}
        onContextMenu={(e) => e.preventDefault()}
      />
      {ref3d && (
        <Place3d s={s} c={ref3d} viewer={viewer} open={open} pieces={() => orderedMembers(s.model, a)} />
      )}
      <div class="cab-editor-open">
        {Object.keys(model.views3d).length > 0 && <RenderMode s={s} />}
        <label class="check" title="Dvířka otevřená o 90° na straně pantu, zásuvky povysunuté">
          <input
            type="checkbox"
            data-testid="asm-3d-open"
            checked={open}
            onChange={(e) => setOpen(e.currentTarget.checked)}
          />
          otevřít dvířka
        </label>
      </div>
    </>
  );
}
