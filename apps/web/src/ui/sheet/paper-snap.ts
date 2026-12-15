// Přichycení na papíře = stejná služba jako kreslení v půdorysu (základ 20; připomínka uživatele 2026-12-13
// k editoru razítka: standard 2D kreslení): resolveSnap z jádra – konec, střed, průsečík, kolmo, na čáře,
// roh obrysu (razítko / rámeček listu), čára drží směr (kroky 15°, Shift 0 / 90°, rovnoběžně a kolmo k čarám),
// pomocné čáry vodorovně a svisle od bodů kresby, řádky zarovnání textů (účaří, střed, horní hrana).
// Na papíře se volná délka zaokrouhluje po 0,5 mm (v půdorysu 10 mm). Alt přichycení vypne.
import { flag } from '../../flags.ts';
import type { DraftHost } from '../../interaction/tools/draft/draft-engine.ts';
import {
  draftOwnerId,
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
  /** Polární úhly (F10); chybí = zapnuté. */
  readonly polar?: boolean;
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
  const own = [...snapDrafts(model, owner, exclude), ...basePoint(model, owner)];
  const drafts = outline ? [...own, outlineDraft(outline)] : own;
  const kind = owner.kind === 'storey' || owner.kind === 'section' ? 'sheet' : owner.kind;
  const items = paperDrafts(model, kind, draftOwnerId(owner)).filter((d) => !exclude.has(d.id));
  return resolveSnap([], raw, {
    tolerance: px(SNAP_PX),
    from: q.from ?? null,
    prevDir: q.prevDir ?? null,
    orthoOnly: q.shift ?? false,
    disabled: q.alt ?? false,
    angleStep: PAPER_ANGLE_STEP,
    ...(q.polar === false && { polar: false }),
    edgeDirs: edgeDirs(drafts),
    roundStep: PAPER_ROUND,
    drafts,
    rows: textAlignRows(items, q.textHeight),
    ...(q.guidePoints && { guidePoints: q.guidePoints }),
  });
}

/** Bod vložení bloku Editoru 2D (ED2) jako bod přichycení „bod vložení“. */
function basePoint(model: Model, owner: DraftOwner): SnapDraft[] {
  const b = owner.kind === 'block' ? model.blocks?.[owner.blockId] : undefined;
  return b ? [{ ownerId: '', segments: [], points: [b.base], centers: [], label: 'bod vložení' }] : [];
}

/**
 * Volby obrazovky do přichycení (F3 přichytávání, F8 ortho obrací Shift, F10 polární úhly – ED2): stejně jako
 * v půdorysu (snap-cache.ts).
 */
export function screenSnap(
  s: { screen: { snap: boolean; ortho: boolean; polar: boolean } },
  q: PaperSnapRequest,
): PaperSnapRequest {
  // Bez přepínače ed2 přichycení na papíře nečte volby obrazovky (dnešní chování).
  if (!flag('ed2')) return q;
  return {
    ...q,
    shift: (q.shift ?? false) !== s.screen.ortho,
    alt: (q.alt ?? false) || !s.screen.snap,
    polar: s.screen.polar,
  };
}

/** Vlastník pro motor kreslení (draft.create › storeyId / sectionId / sheetId / titleBlockId / blockId). */
export function draftHostOwner(o: DraftOwner): ReturnType<DraftHost['owner']> {
  if (o.kind === 'sheet') return { sheetId: o.sheetId };
  if (o.kind === 'block') return { blockId: o.blockId };
  if (o.kind === 'titleBlock') return { titleBlockId: o.titleBlockId };
  if (o.kind === 'section') return { sectionId: o.sectionId };
  return { storeyId: o.storeyId };
}

/** Výška textu pro řádky zarovnání: vkládaný text nástrojem Text má výchozí výšku. */
export const NEW_TEXT_HEIGHT = DRAFT_TEXT_HEIGHT;
