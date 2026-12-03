// Průřezová pravidla na jednom místě (základ 7): tabulka „pravidlo × druh prvku“ a zároveň registr druhů
// prvků (revize 01-10, 06-4). Kóty, zámky, přichytávání, posuny, mazání, hostitelé, výběr, skrytí v pohledu
// i „co patří podlaží“ se řídí touto tabulkou, ne výčtem v každé službě. Nový druh prvku = nový řádek
// v kinds-*.ts; test úplnosti (registry.test.ts) hlídá, že žádný záznam modelu s id nezůstane mimo.
import { ANNOTATION_KINDS } from './kinds-annot.ts';
import { BUILD_KINDS } from './kinds-build.ts';
import { HOSTED_KINDS } from './kinds-hosted.ts';
import type { CrossRules, ElementKind } from './kind-types.ts';

export type {
  CrossRules,
  DeleteCascade,
  ElementKind,
  KindHome,
  MemberKind,
  SnapKind,
  ViewHide,
} from './kind-types.ts';

/** Pořadí řádků = pořadí průchodu „všechny prvky modelu“: konstrukce, prvky v hostitelích, anotace. */
export const CROSS_RULES: Readonly<Record<ElementKind, CrossRules>> = {
  ...BUILD_KINDS,
  ...HOSTED_KINDS,
  ...ANNOTATION_KINDS,
};

export const ELEMENT_KINDS = Object.keys(CROSS_RULES) as ElementKind[];

export const rulesFor = (kind: ElementKind): CrossRules => CROSS_RULES[kind];
