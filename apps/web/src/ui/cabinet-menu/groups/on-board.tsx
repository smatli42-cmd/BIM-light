// Doplňky: konzole, trny, háčky, lišta, zrcadlo a polička. Bez vybrané desky je dlaždice vezme do ruky a místo ukáže klik.
import { GROUPS } from '../catalog.ts';
import type { MenuCtx } from '../ctx.ts';
import { ownBrackets } from '../own-parts.ts';
import { Fns, Note } from '../parts.tsx';
import { boardOf } from '../targets-job.ts';
import { OwnTiles } from './own-tiles.tsx';

/** Bez vybrané desky věta, že desku ukáže až klik; deska stolu se bere sama. */
export const ClickLater = ({ x, text }: { x: MenuCtx; text: string }) =>
  boardOf(x) ? null : <Note>{text}</Note>;

export function Fittings({ x }: { x: MenuCtx }) {
  const [under, ...rest] = GROUPS.kovani.parts;
  const b = boardOf(x);
  return (
    <>
      <ClickLater x={x} text="Vyberte doplněk a pak klikněte v kresbě na desku, kam patří." />
      {under && <Fns x={x} title={under[0]} ids={under[1]} />}
      {(!b || b.orientation === 'flat') && (
        <OwnTiles
          {...{ x, testid: 'cm-bracket', title: 'Vlastní konzole', ai: 'Vlastní konzole od AI' }}
          list={ownBrackets(x.s.model)}
          job={(_, template) => ({ kind: 'fitting', fitting: 'bracket', template })}
        />
      )}
      {rest.map(([title, ids]) => (
        <Fns key={title} x={x} title={title} ids={ids} />
      ))}
    </>
  );
}
