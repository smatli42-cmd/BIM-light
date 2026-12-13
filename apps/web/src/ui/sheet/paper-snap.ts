// Přichycení na papíře = stejná služba jako kreslení v půdorysu (základ 20; připomínka uživatele 2026-12-13
// k editoru razítka: standard 2D kreslení): resolveSnap z jádra – konec, střed, průsečík, kolmo, na čáře,
// roh obrysu (razítko / rámeček listu), čára drží směr (kroky 15°, Shift 0 / 90°, rovnoběžně a kolmo k čarám),
// pomocné čáry vodorovně a svisle od bodů kresby, řádky zarovnání textů (účaří, střed, horní hrana).
// Na papíře se volná délka zaokrouhluje po 0,5 mm (v půdorysu 10 mm). Alt přichycení vypne.
import {
  DRAFT_TEXT_HEIGHT,
  paperDrafts,
  resolveSnap,
  snapDrafts,
  textAlignRows,
  type DraftOwner,
  type Id,
  type Model,
  type SnapDraft,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import { SNAP_PX } from '../../session/session.ts';

/** Krok zaokrouhlení volné délky a bodu na papíře (mm). */
export const PAPER_ROUND = 0.5;
/** Krok polárního sledování (°) – jako 2D kresba v půdorysu. */
export const PAPER_ANGLE_STEP = 15;

export interface PaperRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Popisek rohu („roh razítka“, „roh rámečku“). */
  readonly label: string;
}

export interface PaperSnapRequest {
  readonly from?: Vec2 | null;
  readonly prevDir?: number | null;
  readonly shift?: boolean;
  readonly alt?: boolean;
  /** Položky, které se právě táhnou (nepřichytávají se samy k sobě). */
  readonly exclude?: Id | readonly Id[];
  /** Už položené body rozpracované kresby (pomocné čáry i od nich). */
  readonly guidePoints?: readonly Vec2[];
  /** Výška vkládaného / taženého textu (mm) – řádky zarovnání posunuté na jeho účaří a horní hranu. */
  readonly textHeight?: number;
}

/** Obrys (razítko, rámeček) jako položka kresby pro přichycení: hrany „na čáře“, rohy, průsečíky. */
function outlineDraft(r: PaperRect): SnapDraft {
  const p = [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ];
  const segments = p.map((a, i) => ({ kind: 'line' as const, start: a, end: p[(i + 1) % 4] as Vec2 }));
  return { ownerId: '', segments, points: p, centers: [], label: r.label };
}

/** Směry čar kresby (rovnoběžně a kolmo k nim při kreslení). */
function edgeDirs(drafts: readonly SnapDraft[]): number[] {
  const out: number[] = [];
  for (const d of drafts)
    for (const g of d.segments) {
      if (g.kind !== 'line' || Math.hypot(g.end.x - g.start.x, g.end.y - g.start.y) < 1) continue;
      const a = Math.atan2(g.end.y - g.start.y, g.end.x - g.start.x);
      const k = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
      if (!out.some((x) => Math.abs(x - k) < 0.0017)) out.push(k);
    }
  return out;
}

/** Bod pod kurzorem na papíře (mm); `px` převádí pixely obrazovky na mm papíru. */
export function paperSnap(
  model: Model,
  owner: DraftOwner,
  outline: PaperRect | null,
  px: (n: number) => number,
  raw: Vec2,
  q: PaperSnapRequest = {},
): SnapResult {
  const exclude = new Set(typeof q.exclude === 'string' ? [q.exclude] : (q.exclude ?? []));
  const own = snapDrafts(model, owner, exclude);
  const drafts = outline ? [...own, outlineDraft(outline)] : own;
  const kind = owner.kind === 'sheet' ? 'sheet' : 'titleBlock';
  const id = owner.kind === 'sheet' ? owner.sheetId : owner.kind === 'titleBlock' ? owner.titleBlockId : '';
  const items = paperDrafts(model, kind, id).filter((d) => !exclude.has(d.id));
  return resolveSnap([], raw, {
    tolerance: px(SNAP_PX),
    from: q.from ?? null,
    prevDir: q.prevDir ?? null,
    orthoOnly: q.shift ?? false,
    disabled: q.alt ?? false,
    angleStep: PAPER_ANGLE_STEP,
    edgeDirs: edgeDirs(drafts),
    roundStep: PAPER_ROUND,
    drafts,
    rows: textAlignRows(items, q.textHeight),
    ...(q.guidePoints && { guidePoints: q.guidePoints }),
  });
}

/** Výška textu pro řádky zarovnání: vkládaný text nástrojem Text má výchozí výšku. */
export const NEW_TEXT_HEIGHT = DRAFT_TEXT_HEIGHT;
