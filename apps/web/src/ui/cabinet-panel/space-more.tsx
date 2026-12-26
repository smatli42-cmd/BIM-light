// Délka výsuvu zásuvek vybrané přihrádky.
import { type CabinetSpace, type GridPath } from '@bim-light/core';
import { Select } from './fields.tsx';
import type { PanelCtx } from './ctx.ts';

interface Props {
  ctx: PanelCtx;
  path: GridPath;
  sp: CabinetSpace;
}

const DEPTHS = [250, 300, 350, 400, 450, 500, 550, 600, 650];
const DEPTH_ITEMS = [['', 'podle hloubky'] as const, ...DEPTHS.map((d) => [String(d), `${d} mm`] as const)];

/** Délka výsuvu zásuvek: kratší zásuvka kolem sifonu; prázdné = podle hloubky skříně. */
export function DrawerDepth({ ctx, path, sp }: Props) {
  if (sp.front !== 'drawers') return null;
  const set = (v: string) =>
    ctx.s.run('cabinet.setSpace', { cabinetId: ctx.c.id, path, drawerDepth: v ? Number(v) : null });
  return (
    <Select
      label="Délka výsuvu zásuvek"
      testid="space-drawer-depth"
      value={sp.drawerDepth ? String(sp.drawerDepth) : ''}
      items={DEPTH_ITEMS}
      on={set}
    />
  );
}
