// Stisk nástrojem Výběr na anotace a značky, které mají přednost před prvky pod nimi: počátek rastru
// obkladu, značka řezu, výšková kóta v půdorysu, čára 2D kresby (plocha šrafy až po prvcích), popis okna, značka stěny, popis a zlom vybraného schodiště.
import type { Session } from '../../../session/session.ts';
import type { Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import { pressDraft } from './draft-modes.ts';
import { pressFootingMark } from './footing-mark-modes.ts';
import { pressPlanLevel } from './plan-level-modes.ts';
import { pressSection } from './section-modes.ts';
import { pressStairMark } from './stair-mark-mode.ts';
import { pressTileOrigin } from './tile-origin-mode.ts';
import { pressWallTag } from './wall-tag-press.ts';
import { pressWindowTag } from './window-tag-mode.ts';

export const pressAnnotation = (s: Session, p: PointerInfo): Mode | null =>
  pressTileOrigin(s, p) ??
  pressSection(s, p) ??
  pressPlanLevel(s, p) ??
  pressDraft(s, p) ??
  pressFootingMark(s, p) ??
  pressWindowTag(s, p) ??
  pressWallTag(s, p) ??
  pressStairMark(s, p);
