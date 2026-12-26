// Obrázek skříně s výběrem přihrádky v panelu (Vnitřek, Čela).
import { Cap } from './fields.tsx';
import { ElevationPic } from './pics-cabinet.tsx';
import { leavesOf } from './summary.ts';
import type { PanelCtx } from './ctx.ts';

/** Vybraná přihrádka a její změna příkazem cabinet.setSpace. */
export function useLeaf(ctx: PanelCtx) {
  const leaf = leavesOf(ctx.c)[ctx.sel];
  const set = (p: Record<string, unknown>) =>
    leaf && ctx.s.run('cabinet.setSpace', { cabinetId: ctx.c.id, path: leaf.path, ...p });
  return { leaf, set };
}

/** Obrázek skříně s výběrem přihrádky klikem a věta, která je vybraná. */
export function SpacePicker({ ctx, mode }: { ctx: PanelCtx; mode: 'in' | 'front' }) {
  const n = leavesOf(ctx.c).length;
  const [w, h] = ctx.wide ? [ctx.w, 190] : [ctx.w, 168];
  return (
    <>
      <div class="cp-pic">
        <ElevationPic m={ctx.s.model} c={ctx.c} w={w} h={h} mode={mode} sel={ctx.sel} pick={ctx.pick} />
      </div>
      {n > 1 && (
        <Cap>
          Vybraná je <b>přihrádka {ctx.sel + 1}</b> z {n}. Jinou vybereš klikem do obrázku.
        </Cap>
      )}
    </>
  );
}
