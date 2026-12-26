// Velká kresba editoru sestavy při práci s čalouněním: řada kusů (sedák do mezery, panel na čelo) nebo rozvinutá plocha
// zvolené desky – tytéž kresby jako v editoru skříně. Ve 3D se panel klade rovnou na plochu pod kurzorem.
import { faceOf, itemPickKind, type Cabinet, type FurnitureAssembly } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { softItem, softPiece } from '../../session/assembly-soft.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import { faceTitle } from '../item-place/face-names.ts';
import { FaceStage } from '../item-place/FaceStage.tsx';
import { RowStage } from '../item-place/RowStage.tsx';
import { unfoldOf, type Unfold } from '../item-place/unfold.ts';
import type { AssemblyViewKind } from './assembly-pics.tsx';

export type SoftUnfold = Unfold & { readonly c: Cabinet };

/** Co velká kresba ukáže; null = pohled na celou sestavu. */
export function softUnfold(
  s: Session,
  a: FurnitureAssembly,
  main: AssemblyViewKind | '3d',
): SoftUnfold | null {
  const c = softPiece(s, a);
  if (!c) return null;
  if (placeToolOf(c.id)) {
    const u = unfoldOf(s.model, c, '3d', false);
    if (u) return { ...u, c };
    return main === '3d' ? null : { kind: 'row', key: 'nastroj', c };
  }
  const it = softItem(s, a);
  if (!it) return null;
  const kind = itemPickKind(s.model, it);
  if (kind === 'mezi') return { kind: 'row', key: it.id, c };
  const face = faceOf(it);
  // Varná deska a dřez: pracovní deska shora, kde jdou číst odstupy od hran.
  const flat = kind === 'panel' || (!!face && 'worktop' in face.host);
  return flat && face && main !== '3d' ? { kind: 'face', face, key: it.id, c } : null;
}

/** Klik na malý pohled kresbu vybraného panelu schová, dokud se výběr nezmění; nástroj v ruce ji drží. */
export function useSoftUnfold(s: Session, a: FurnitureAssembly | undefined, main: AssemblyViewKind | '3d') {
  const [hidden, setHidden] = useState<string | null>(null);
  const u = a && flag('nabytek-menu') ? softUnfold(s, a, main) : null;
  useEffect(() => void (hidden && u?.key !== hidden && setHidden(null)), [u?.key]);
  const shown = u && (placeToolOf(u.c.id) || u.key !== hidden) ? u : null;
  return { unfold: shown, hide: () => setHidden(u?.key ?? null) };
}

export const softTitle = (s: Session, u: SoftUnfold): string =>
  u.kind === 'row' ? 'Řada skříní' : faceTitle(s.model, u.c.id, u.face);

export function SoftStage({ s, u, index }: { s: Session; u: SoftUnfold; index: number }) {
  if (u.kind === 'row') return <RowStage s={s} c={u.c} win={index} alien />;
  return <FaceStage key={softTitle(s, u)} s={s} c={u.c} face={u.face} win={index} alien />;
}
