// Doplňky: dlaždice toho, co jde na vybranou desku.
import { GROUPS } from '../catalog.ts';
import { pickedBoard, type MenuCtx } from '../ctx.ts';
import { Fns, Note } from '../parts.tsx';
import { PICK_BOARD } from '../targets-boards.ts';

/** Bez vybrané desky věta, co kliknout; deska stolu se bere sama. */
export const PickFirst = ({ x }: { x: MenuCtx }) =>
  pickedBoard(x.c) || x.c.kind === 'table' ? null : <Note>{PICK_BOARD}</Note>;

export function Fittings({ x }: { x: MenuCtx }) {
  return (
    <>
      <PickFirst x={x} />
      {GROUPS.kovani.parts.map(([title, ids]) => (
        <Fns key={title} x={x} title={title} ids={ids} />
      ))}
    </>
  );
}
