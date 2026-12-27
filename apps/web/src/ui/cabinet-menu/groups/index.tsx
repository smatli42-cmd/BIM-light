// Obsah skupin panelu nábytku. Skupina bez vlastní stránky ukáže dlaždice svých funkcí z catalog.ts; vlastní stránku
// mají ty, které nastavují dnešní pole. Další etapa vymění jen řádek své skupiny.
import type { ComponentType } from 'preact';
import { GROUPS, type GroupId, type SubId } from '../catalog.ts';
import { CutoutsPage, ShapePage } from '../board-pages.tsx';
import type { MenuCtx } from '../ctx.ts';
import { Fns } from '../parts.tsx';
import { Templates } from './library.tsx';
import { NewPart } from './new-part.tsx';
import { AiParts, Objects } from './parts-library.tsx';
import { Soft } from './soft.tsx';
import { Appliances, FrontPage, HandlePage, LookPage } from './fronts.tsx';
import { Graphics } from './graphics.tsx';
import { SlidingPage } from './sliding.tsx';
import { Fittings } from './on-board.tsx';
import { Accessories, Base, Top } from './table.tsx';
import { BaseProfiles } from './table-profiles.tsx';
import { BentPage } from './bent.tsx';
import { PlinthPage } from './plinth.tsx';
import { PathPage } from './profile-path.tsx';
import { SlatsPage } from './slats.tsx';
import { StripsPage } from './strips.tsx';

type Page = ComponentType<{ x: MenuCtx }>;

export const GROUP_PAGES: Readonly<Partial<Record<GroupId, Page>>> = {
  cela: FrontPage,
  vzhled: LookPage,
  uchytky: HandlePage,
  vestavby: Appliances,
  calouneni: Soft,
  kovani: Fittings,
  grafika: Graphics,
  sokl: PlinthPage,
  listy: StripsPage,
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

export const SUB_PAGES: Readonly<Record<SubId, Page>> = {
  podProfil: BaseProfiles,
  posuvne: SlidingPage,
  ohyby: BentPage,
  lamely: SlatsPage,
  profil: PathPage,
  vyrezy: CutoutsPage,
  hrany: ShapePage,
  novyDil: NewPart,
  predmety: Objects,
};
