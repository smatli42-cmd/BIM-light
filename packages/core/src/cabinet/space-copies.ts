// Obsah přihrádky při dělení (vyčleněno z commands/cabinet/spaces.ts, velikost souboru): kopie přihrádky do n dílů
// a zapnutí šatní tyče. Používají je příkazy přihrádek i vkládání do vnitřku (inside-plan.ts).
import type { SplitDir } from '../panel-grid/types.ts';
import { drawerShare } from './drawers.ts';
import type { CabinetSpace, DoorHinge, SpaceNode } from './types.ts';

/** Šatní tyč zapnout / vypnout (zkratka k cabinet.setRails): zapnutí přidá pevnou pod horní deskou. */
export function withRail(sp: CabinetSpace, on: boolean): CabinetSpace {
  if (!on) return (({ rails: _r, ...x }) => x)(sp);
  return sp.rails?.length ? sp : { ...sp, rails: [{ id: 't1', kind: 'fixed' }] };
}

/**
 * Opak dělení páru dvířek (copies): dvířka vlevo a vpravo vedle sebe tvoří po zrušení příčky zase pár – čelo vypadá
 * stejně, jen bez příčky za ním. null = k sobě nepatří.
 */
export function pairOf(a: SpaceNode, b: SpaceNode): CabinetSpace | null {
  if (a.kind !== 'panel' || b.kind !== 'panel') return null;
  const [l, r] = [a as CabinetSpace, b as CabinetSpace];
  if (l.front !== 'door' || r.front !== 'door' || r.hinge !== 'right' || l.hinge === 'right') return null;
  const { hinge: _h, ...rest } = l;
  return { ...rest, front: 'doors' };
}

/** Kopie přihrádky do n dílů; pár dvířek dělený na sloupce dá každému dílu jedna dvířka. */
export function copies(sp: CabinetSpace, dir: SplitDir, n: number, frontOnly = false): CabinetSpace[] {
  // Vodorovně (připomínka uživatele – „dělí na víc částí“): díly nad sebou police nepřevezmou (dělí je
  // příčka) a zásuvky se rozdělí; dělení jen čela police mezi díly rozdělí (žádná nezmizí). Svisle má
  // každý sloupec police i zásuvky celé.
  const share = (k: number, i: number) => Math.floor(k / n) + (i < k % n ? 1 : 0);
  if (dir === 'rows') {
    // Počet zásuvek se dělí, poměry výšek čel by k němu neseděly.
    const { drawerHeights: _h, ...base } = sp;
    return Array.from({ length: n }, (_, i) => ({
      ...(i > 0 ? withRail(base, false) : base),
      shelves: frontOnly ? share(sp.shelves, i) : 0,
      ...(sp.pullOuts !== undefined && { pullOuts: frontOnly ? share(sp.pullOuts, i) : 0 }),
      ...(sp.drawers !== undefined && { drawers: drawerShare(sp.drawers, n, i) }),
    }));
  }
  return Array.from({ length: n }, (_, i): CabinetSpace => {
    if (sp.front !== 'doors') return sp;
    const hinge: DoorHinge = i < n / 2 ? 'left' : 'right';
    return { ...sp, front: 'door', hinge };
  });
}
