// Vložit ze schránky (Ctrl+V, Ctrl+D, Vložit ze souboru…): náhled se nese na myši, klik vloží. V témže
// projektu stěny přes wall.paste, výběr všech druhů a skupiny přes selection.copy; z jiného projektu (nebo když
// originál zmizel) balíček s plnými daty přes clipboard.paste. Vše vkládá do podlaží aktivního pohledu.
import {
  add,
  allWallGeometry,
  boundsOf,
  leftNormal,
  mul,
  norm,
  pickIdsOf,
  selectionGrips,
  sub,
  type ClipPackage,
  type DefinitionUse,
  type Vec2,
} from '@bim-light/core';
import type { Overlay } from '../../types.ts';
import { typeThickness } from '../wall-links.ts';
import { PointCommand } from './base.ts';
import { groupUi, selectIds } from '../../../session/groups.ts';
import { pasteMode, pasteNote } from '../../clip-share.ts';

/** Obrysy stěn a obálka výběru z balíčku (náhled bez přepočtu celého vložení při každém pohybu myši). */
function packageGhosts(pkg: ClipPackage): Vec2[][] {
  const walls = [...allWallGeometry(pkg.model, pkg.storeyId).values()].flatMap((g) =>
    g.outlines.map((o) => [...o]),
  );
  const pts = selectionGrips(pkg.model, pkg.selection).map((g) => g.point);
  if (!pts.length) return walls;
  const b = boundsOf(pts);
  const box = [
    { x: b.x0, y: b.y0 },
    { x: b.x1, y: b.y0 },
    { x: b.x1, y: b.y1 },
    { x: b.x0, y: b.y1 },
  ];
  return [...walls, box];
}

export class PasteTool extends PointCommand {
  readonly id = 'paste';
  protected readonly steps = ['Klikni na místo vložení (přichytává se). Esc ruší.'];
  private ghostCache: { pkg: ClipPackage; ghosts: Vec2[][] } | null = null;

  /** Na jiném podlaží se kurzor chytí v místě originálu – kopie padne přesně nad něj (Revit „zarovnaně“). */
  protected override ownPoints() {
    const c = this.s.clipboard;
    const away = c?.pkg && c.projectId === this.s.model.project.id && c.pkg.storeyId !== this.s.storeyId;
    return c && away ? [{ ...c.base, label: 'místo originálu' }] : [];
  }

  protected click(p: Vec2) {
    const c = this.s.clipboard;
    const mode = pasteMode(this.s);
    if (!c || !mode) {
      if (c?.packError) this.s.toast(c.packError, 'bad');
      return this.s.setTool('select');
    }
    if (mode === 'pkg') return this.pastePackage(c.pkg as ClipPackage, p);
    if (mode === 'sel') {
      const r = this.s.run('selection.copy', this.selParams(p));
      this.s.setTool('select');
      if (r.ok) selectIds(this.s, r.created);
      return;
    }
    const r = this.s.run('wall.paste', {
      storeyId: this.s.storeyId,
      walls: c.walls,
      connections: c.connections,
      vector: sub(p, c.base),
    });
    this.s.setTool('select');
    if (r.ok) this.s.selection.only('wallIds', pickIdsOf(this.s.model, r.created).wallIds ?? []);
  }

  private pastePackage(pkg: ClipPackage, p: Vec2) {
    const info = this.s.editor.query('clipboard.inspect', { package: pkg });
    const uses = info.ok ? (info.data as { definitions: DefinitionUse[] }).definitions : [];
    const groups = groupUi(this.s).linked ? 'linked' : 'independent';
    const r = this.s.run('clipboard.paste', { package: pkg, storeyId: this.s.storeyId, point: p, groups });
    this.s.setTool('select');
    if (!r.ok) return;
    selectIds(this.s, r.created);
    this.s.toast(pasteNote(pkg, r.created.length, uses));
  }

  private selParams(p: Vec2) {
    const c = this.s.clipboard;
    const groups = groupUi(this.s).linked ? 'linked' : 'independent';
    return { ...c?.sel, vector: c ? sub(p, c.base) : { x: 0, y: 0 }, groups, storeyId: this.s.storeyId };
  }

  protected preview(): Overlay {
    const c = this.s.clipboard;
    if (!c || !this.cur) return {};
    const mode = pasteMode(this.s);
    const v = sub(this.cur, c.base);
    if (mode === 'sel')
      return { previewModel: this.s.editor.preview('selection.copy', this.selParams(this.cur)) };
    if (mode === 'pkg' && c.pkg) {
      if (this.ghostCache?.pkg !== c.pkg) this.ghostCache = { pkg: c.pkg, ghosts: packageGhosts(c.pkg) };
      return { ghosts: this.ghostCache.ghosts.map((g) => g.map((q) => add(q, v))) };
    }
    const ghosts = c.walls.map((w) => {
      const a = add(w.path.start, v);
      const b = add(w.path.end, v);
      const t = typeThickness(this.s.model, w.typeId) * (w.side === 'left' ? 1 : -1);
      const n = mul(leftNormal(norm(sub(b, a))), t);
      return [a, b, add(b, n), add(a, n)];
    });
    return { ghosts };
  }
}
