// Celistvost – díly skříně po dráze (A3d) u skříně i u těla typu skříně a vazby na jednotlivé dílce. Chybějící materiál
// nebo profil je chyba. Chybějící dílec je jen varování: díl má uloženou dráhu a kus na ploše dál stojí, kde byl;
// za běhu to ošetří board-gone.ts a mount-follow.ts, tady jde o soubor poškozený zvenku.
import type { Cabinet } from '../cabinet/types.ts';
import type { FaceHost } from '../item/mount-types.ts';
import { who, type Owner, type Report } from './report.ts';

type Body = Pick<Cabinet, 'boards' | 'bentBoards' | 'slatClads'>;

function boardGone(r: Report, o: Owner, field: string, c: Pick<Cabinet, 'boards'>, id: string | undefined) {
  if (id === undefined || c.boards.some((b) => b.id === id)) return;
  r.add('stale-ref', o, field, `${who(o)}: dílec ${id} ve skříni není (pole ${field})`);
}

/** Ohýbané desky a lamely (`at` = `body.` u typu skříně). */
export function pathPartRefs(r: Report, o: Owner, c: Body, at = ''): void {
  c.bentBoards?.forEach((b, i) => {
    const f = `${at}bentBoards[${i}]`;
    r.ref(o, `${f}.materialId`, 'materials', b.materialId ?? undefined);
    r.ref(o, `${f}.bend.materialId`, 'materials', b.bend.materialId ?? undefined);
    boardGone(r, o, `${f}.follow.boardId`, c, b.follow?.boardId);
  });
  c.slatClads?.forEach((s, i) => {
    const f = `${at}slatClads[${i}]`;
    r.ref(o, `${f}.profileId`, 'profiles', s.profileId);
    r.ref(o, `${f}.materialId`, 'materials', s.materialId ?? undefined);
    r.ref(o, `${f}.backing.materialId`, 'materials', s.backing?.materialId ?? undefined);
    const h = s.host;
    if (h.kind === 'board') boardGone(r, o, `${f}.host.id`, c, h.id);
    if (h.kind === 'path') boardGone(r, o, `${f}.host.follow.boardId`, c, h.follow?.boardId);
    if (h.kind === 'bent' && !c.bentBoards?.some((b) => b.id === h.id))
      r.add(
        'stale-ref',
        o,
        `${f}.host.id`,
        `${who(o)}: ohýbaná deska ${h.id} ve skříni není (pole ${f}.host.id)`,
      );
  });
}

/** Kus na dílci skříně: dílec v ní musí být (skříň hlídá odkaz výš). */
export function faceBoardGone(r: Report, o: Owner, h: FaceHost): void {
  const c = 'board' in h && r.model.cabinets[h.board[0]];
  if (c) boardGone(r, o, 'mount.host.board[1]', c, h.board[1]);
}
