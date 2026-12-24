// Řetěz stěn: stav řetězu, napojení nového úseku na předchozí stěnu / existující stěny (základ 24)
// a popisek přichycení u kurzoru. Používá nástroj Stěna (wall-tool.ts) i Oblouková stěna.
import { tangentAt, type HistoryMark, type Id, type Path, type SnapResult, type Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { connectionAt } from './wall-links.ts';

export interface Chain {
  pt: Vec2;
  first: Vec2;
  prevDir: number | null;
  count: number;
  lastWallId: Id | null;
  firstWallId: Id | null;
  stack: ChainStep[];
}

/** Stav řetězu před nakreslením stěny a místo v historii těsně před jejím příkazem a po něm. */
export interface ChainStep {
  pt: Vec2;
  prevDir: number | null;
  lastWallId: Id | null;
  before: HistoryMark;
  after: HistoryMark;
}

/**
 * Krok zpět v řetězu (Backspace, Ctrl+Z; revize 50-3): vrátí právě stěnu `wallId` tohoto řetězu, ne
 * „poslední krok historie“. Když je její nakreslení posledním krokem a model se od něj nezměnil, krok se
 * z historie vyjme (jako by nebyl – Znovu ho nevrátí). Když mezi kliky proběhl jiný příkaz (info box, AI),
 * smaže se konkrétní stěna příkazem wall.delete. Vrací false, když není co vracet nebo smazání neprošlo.
 */
export function chainBack(s: Session, c: Chain): boolean {
  const step = c.stack.at(-1);
  if (!step || !removeChainWall(s, c.lastWallId, step)) return false;
  c.stack.pop();
  c.pt = step.pt;
  c.prevDir = step.prevDir;
  c.lastWallId = step.lastWallId;
  c.count--;
  if (c.count === 0) c.firstWallId = null;
  return true;
}

/** Vyjme z historie krok řetězu, když je poslední a model se od něj nezměnil; jinak false. */
export function rolledBack(s: Session, step: Pick<ChainStep, 'before' | 'after'>): boolean {
  const e = s.editor;
  const isLast = e.canUndoFrom(step.before) && !e.canUndoFrom(step.after);
  if (!isLast || s.model !== step.after.model) return false;
  e.rollback(step.before);
  return true;
}

function removeChainWall(s: Session, wallId: Id | null, step: ChainStep): boolean {
  if (rolledBack(s, step)) return true;
  return !wallId || !s.model.elements[wallId] || s.run('wall.delete', { wallIds: [wallId] }).ok;
}

/**
 * Srovná řetěz s modelem před dalším úsekem (revize 51-3): stěnu řetězu mohl mezi kliky smazat jiný příkaz
 * (AI, info box). Smazaná poslední stěna = další úsek se napojí podle polohy; smazaná první stěna = obrys už
 * na ni uzavřít nejde, řetěz se počítá od tohoto bodu.
 */
export function syncChain(s: Session, c: Chain): void {
  const gone = (id: Id | null) => id !== null && !s.model.elements[id];
  if (gone(c.lastWallId)) c.lastWallId = null;
  if (!gone(c.firstWallId)) return;
  c.firstWallId = null;
  c.first = c.pt;
  c.count = 0;
}

/** Napojení úseku: začátek na předchozí stěnu řetězu, konec na první stěnu (uzavření) nebo jinou. */
export function chainLinks(s: Session, c: Chain, path: Path, closing: boolean) {
  const conns: { end: 'start' | 'end'; wallId: Id; at: string }[] = [];
  const startLink = c.lastWallId
    ? { wallId: c.lastWallId, at: 'ATEND' }
    : connectionAt(s, c.pt, [], tangentAt(path, 'start'));
  if (startLink) conns.push({ end: 'start', ...startLink });
  const back = tangentAt(path, 'end');
  const endLink = closing
    ? { wallId: c.firstWallId as Id, at: 'ATSTART' }
    : connectionAt(s, path.end, c.lastWallId ? [c.lastWallId] : [], { x: -back.x, y: -back.y });
  if (endLink) conns.push({ end: 'end', ...endLink });
  return conns;
}

export function snapLabel(r: SnapResult): string {
  const sn = r.snap;
  if (!sn) return '';
  return sn.count > 1 ? `${sn.label} ${sn.index + 1}/${sn.count} (C = další)` : sn.label;
}
