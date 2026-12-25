// Vkládání po jedné (připomínka uživatele 2026-12-12): v editoru skříně jeden klik vloží právě jednu
// entitu a Shift + klik jednu ubere – police, příčka / pevná police dělením, dvířka (křídlo), zásuvka,
// šatní tyč, úchytka, dolištování. Zdvojení desky jen výslovnou akcí Zdvojit (shelf-actions.ts).
// Tabulka „co se vkládá → kolik → Shift“: docs/STAV-nabytek.md (Rozhodl Code 80).
import {
  fittedFillers,
  FILLER_SIDES,
  type Cabinet,
  type CabinetHandleKind,
  type GridPath,
} from '@bim-light/core';
import { pickSpaces } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { each, handle, leaves, merge, spaceAt, targets } from './editor-actions.ts';
import { fixedShelf } from './shelf-actions.ts';
import { nodeAt, spacesOf } from '@bim-light/core';

const leafOf = (c: Cabinet, path: GridPath) => nodeAt(spacesOf(c), path).kind === 'panel';

/** Nastavitelná police: klik přidá jednu, Shift + klik jednu ubere. */
export function shelves(s: Session, c: Cabinet, less = false) {
  each(s, 'Police', leaves(c), (path) => {
    const cur = spaceAt(c, path)?.shelves ?? 0;
    const next = less ? Math.max(0, cur - 1) : cur + 1;
    if (next !== cur) s.run('cabinet.setSpace', { cabinetId: c.id, path, shelves: next });
  });
}

/** Nic k rozdělení (výběr je prázdný u rozdělené skříně, celé dělení nebo dílec): klik nesmí mlčet. */
export const PICK_SPACE = 'Nejdřív klikni v kresbě na přihrádku, do které má deska přibýt.';

/** Pevná deska do přihrádky `path` z panelu Vnitřek: svisle příčka, vodorovně pevná police. */
export function addBoard(s: Session, c: Cabinet, path: GridPath, dir: 'cols' | 'rows') {
  pickSpaces(s, c.id, [path]);
  if (dir === 'cols') return split(s, c, 'cols', 'board');
  fixedShelf(s, c, false);
  pickSpaces(s, c.id, [[...path, 0]]);
}

/** Čím dělit: deskou, nebo jen čelem (spára v čele bez desky). */
export type SplitMode = 'board' | 'front';

/**
 * Rozdělit: klik vloží jednu příčku (svisle) / pevnou polici (vodorovně) – vybraná přihrádka na dvě;
 * Shift + klik jedno dělení ubere (sloučí to, ve kterém vybraná přihrádka leží).
 */
export function split(s: Session, c: Cabinet, dir: 'cols' | 'rows', mode: SplitMode, less = false) {
  if (less) return merge(s, c);
  const paths = targets(c).filter((p) => leafOf(c, p));
  if (!paths.length) return s.toast(PICK_SPACE);
  each(s, 'Rozdělit přihrádky', paths, (path) =>
    s.run('cabinet.splitSpace', { cabinetId: c.id, path, dir, count: 2, frontOnly: mode === 'front' }),
  );
  if (paths.length === 1) pickSpaces(s, c.id, [[...(paths[0] as GridPath), 0]]);
}

const LEAVES = { none: 0, filler: 0, drawers: 0, integrated: 0, door: 1, doors: 2 } as const;

/** Dvířka: klik přidá jedno křídlo (bez čela → dvířka → pár), Shift + klik jedno ubere. */
export function doorLeaf(s: Session, c: Cabinet, less = false) {
  each(s, 'Dvířka', leaves(c), (path) => {
    const cur = LEAVES[spaceAt(c, path)?.front ?? 'none'];
    const next = Math.min(2, Math.max(0, cur + (less ? -1 : 1)));
    if (next === cur) return;
    const front = (['none', 'door', 'doors'] as const)[next];
    s.run('cabinet.setSpace', { cabinetId: c.id, path, front });
  });
}

/** Šatní tyč: klik ji přidá (jednu na přihrádku), Shift + klik ji ubere. */
export function rail(s: Session, c: Cabinet, less = false) {
  const paths = leaves(c).filter((p) => !!spaceAt(c, p)?.rails?.length === less);
  each(s, 'Šatní tyč', paths, (path) => s.run('cabinet.setSpace', { cabinetId: c.id, path, rail: !less }));
}

/** Úchytka: klik dá úchytku čelu (madlo další klik = další rozteč), Shift + klik ji ubere. */
export const handleOne = (s: Session, c: Cabinet, kind: CabinetHandleKind, less = false) =>
  handle(s, c, less ? null : kind);

/**
 * Dolištování z lišty: klik dotáhne jednu další lištu (vlevo, vpravo, nahoře – první strana s mezerou
 * a bez lišty), Shift + klik ubere poslední. Všechny strany naráz: tlačítko ve vlastnostech skříně.
 */
export function fillerStep(s: Session, c: Cabinet, less = false): string {
  const has = c.corpus?.fillers ?? {};
  if (less) {
    const side = [...FILLER_SIDES].reverse().find((k) => (has[k] ?? 0) > 0);
    if (!side) return 'Dolištování: skříň nemá žádnou lištu';
    s.run('cabinet.setCorpus', { cabinetId: c.id, fillers: { [side]: 0 } });
    return `Dolištování: ubrána lišta ${SIDE_NAMES[side]}`;
  }
  const fit = fittedFillers(s.model, c, FILLER_SIDES);
  const side = FILLER_SIDES.find((k) => !(has[k] ?? 0) && (fit[k] ?? 0) > 0);
  if (!side) return 'Dolištování: další mezera do 300 mm ke stěně, skříni ani stropu není';
  s.run('cabinet.fitFillers', { cabinetId: c.id, sides: [side] });
  return `Dolištování ${SIDE_NAMES[side]}: ${fit[side]} mm`;
}

const SIDE_NAMES = { left: 'vlevo', right: 'vpravo', top: 'nahoře' } as const;
