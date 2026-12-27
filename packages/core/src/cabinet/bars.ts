// Desky dělení přihrádek skříně (vyčleněno ze spaces.ts, velikost souboru): příčka mezi sloupci, pevná
// police mezi řadami; zdvojená deska (připomínka uživatele – 7) = dvě desky u krajů mezery dělení.
import type { LaidBar } from '../panel-grid/layout.ts';
import type { Ctx } from './corpus.ts';
import type { Board } from './types.ts';

type Gen = Omit<Board, 'id'>;
const key = (path: readonly number[]) => path.join('.') || 'r';

/**
 * Zdvojená deska (připomínka uživatele – 7): dělení s uloženou vlastností `double` = dvě desky u krajů
 * mezery (dvě skříně v jednom korpusu, každá s vlastním bokem / policí), mezi nimi mezera (výchozí 0).
 */
/** Deska dělení; `twin` = jedna ze zdvojených (čelo končí na ní, připomínka uživatele 2026-12-11 / 8). */
export type OwnBar = LaidBar & { readonly twin?: boolean };

export function twin(ctx: Ctx, b: LaidBar, double: boolean): OwnBar[] {
  const s = ctx.t('carcass');
  const r = b.rect;
  const cols = b.dir === 'cols';
  if (!double) return [b];
  return cols
    ? [
        { ...b, twin: true, rect: { ...r, x1: r.x0 + s } },
        { ...b, twin: true, rect: { ...r, x0: r.x1 - s } },
      ]
    : [
        { ...b, twin: true, rect: { ...r, z0: r.z1 - s } },
        { ...b, twin: true, rect: { ...r, z1: r.z0 + s } },
      ];
}

export function bars(
  ctx: Ctx,
  list: readonly LaidBar[],
  doubled: (path: readonly number[]) => boolean,
): Gen[] {
  return list.flatMap((x) => {
    const pair = twin(ctx, x, doubled(x.path));
    return pair.map((b, k) => barBoard(ctx, b, k, pair.length));
  });
}

/** Deska dělení: příčka (sloupce) nebo pevná police (řady); u zdvojené k-tá z n. */
function barBoard(ctx: Ctx, b: LaidBar, k: number, n: number): Gen {
  const { t, y0, D } = ctx;
  const deep = D - t('back') - y0;
  const gap = ctx.p.backGap ?? 0;
  const r = b.rect;
  const gen = `bar:${key(b.path)}:${b.index}${k ? ':2' : ''}`;
  const two = n > 1 ? ` zdvojená ${k + 1}/2` : '';
  if (b.dir === 'cols')
    return {
      role: 'carcass',
      name: `příčka${two}`,
      gen,
      orientation: 'side',
      ...{ x: r.x0, y: y0, z: r.z0, length: deep, width: r.z1 - r.z0, thickness: r.x1 - r.x0 },
    };
  return {
    role: 'shelfFixed',
    name: `police pevná${two}`,
    gen,
    orientation: 'flat',
    ...{ x: r.x0, y: y0, z: r.z0, length: r.x1 - r.x0, width: deep - gap, thickness: r.z1 - r.z0 },
  };
}
