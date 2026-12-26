// Obsah skupin panelu nábytku. Skupina bez vlastní stránky ukáže dlaždice svých funkcí z catalog.ts; vlastní stránku
// mají ty, které nastavují dnešní pole. Další etapa vymění jen řádek své skupiny.
import type { ComponentType } from 'preact';
import { PathParts } from '../../cabinet-editor/PathParts.tsx';
import { ProfileParts } from '../../cabinet-editor/ProfileParts.tsx';
import { BoardShape } from '../../cabinet-editor/BoardShape.tsx';
import { BoardCutouts } from '../../cutout/CutoutList.tsx';
import { SlidingDoors } from '../../cabinet-panel/sliding.tsx';
import { GROUPS, type GroupId, type SubId } from '../catalog.ts';
import { pickedBoard, type MenuCtx } from '../ctx.ts';
import { Fns, Note } from '../parts.tsx';
import { PICK_BOARD } from '../targets-boards.ts';
import { Templates } from './library.tsx';
import { NewPart } from './new-part.tsx';
import { AiParts, Objects } from './parts-library.tsx';
import { Soft } from './soft.tsx';
import { Appliances, FrontPage, HandlePage, LookPage } from './fronts.tsx';
import { Fittings } from './on-board.tsx';
import { Accessories, Base, Top } from './table.tsx';
import { BaseProfiles } from './table-profiles.tsx';
import { FillersPage, PlinthPage } from './body.tsx';

type Page = ComponentType<{ x: MenuCtx }>;

export const GROUP_PAGES: Readonly<Partial<Record<GroupId, Page>>> = {
  cela: FrontPage,
  vzhled: LookPage,
  uchytky: HandlePage,
  vestavby: Appliances,
  calouneni: Soft,
  kovani: Fittings,
  sokl: PlinthPage,
  listy: FillersPage,
  aidily: AiParts,
  sablony: Templates,
  deskaSt: Top,
  podnoz: Base,
  doplnky: Accessories,
};

/** Dlaždice funkcí skupiny po částech. */
export const Parts = ({ x, g }: { x: MenuCtx; g: GroupId }) => (
  <>
    {GROUPS[g].parts.map(([title, ids]) => (
      <Fns key={title} x={x} title={title} ids={ids} />
    ))}
  </>
);

export function GroupPage({ x, g }: { x: MenuCtx; g: GroupId }) {
  const Own = GROUP_PAGES[g];
  return Own ? <Own x={x} /> : <Parts x={x} g={g} />;
}

/** Pole vybrané desky; bez desky věta, co vybrat. */
function OfBoard({ x, body }: { x: MenuCtx; body: 'cut' | 'shape' }) {
  const b = pickedBoard(x.c);
  if (!b) return <Note>{PICK_BOARD}</Note>;
  return (
    <div class="cm-dnes">
      {body === 'cut' ? <BoardCutouts s={x.s} c={x.c} b={b} /> : <BoardShape s={x.s} c={x.c} b={b} />}
    </div>
  );
}

export const SUB_PAGES: Readonly<Record<SubId, Page>> = {
  podProfil: BaseProfiles,
  posuvne: ({ x }) => (
    <div class="cm-dnes">
      <SlidingDoors ctx={x} />
    </div>
  ),
  ohyby: ({ x }) => (
    <div class="cm-dnes">
      <PathParts s={x.s} c={x.c} />
    </div>
  ),
  profil: ({ x }) => (
    <div class="cm-dnes">
      <ProfileParts s={x.s} c={x.c} />
    </div>
  ),
  vyrezy: ({ x }) => <OfBoard x={x} body="cut" />,
  hrany: ({ x }) => <OfBoard x={x} body="shape" />,
  novyDil: NewPart,
  predmety: Objects,
};
