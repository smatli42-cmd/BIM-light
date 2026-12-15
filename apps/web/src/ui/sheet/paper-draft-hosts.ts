// Hostitelé plochy papíru (PaperDraft, paper-draft.ts) pro společné motory služby interaction: kreslení
// 2D kresby (DraftEngine) a úpravy (SurfaceEdit / motor úprav) – převod mm papíru a přichycení služby.
import type { DraftHost } from '../../interaction/tools/draft/draft-engine.ts';
import type { DraftToolKind } from '../../interaction/tools/draft/draft-kinds.ts';
import type { EditHost } from '../../interaction/tools/draft-edit/engine.ts';
import { snapLabel } from '../../interaction/tools/wall-chain.ts';
import type { PaperDraft } from './paper-draft.ts';
import { draftHostOwner, NEW_TEXT_HEIGHT } from './paper-snap.ts';

/** Hostitel úprav 2D kresby na papíře (výkres, razítko, blok Editoru 2D). */
export function paperEditHost(pd: PaperDraft): EditHost {
  return {
    s: pd.s,
    owner: () => pd.coreOwner,
    px: (n) => pd.v.px(n),
    snap: (raw, from, shift, alt) => {
      const r = pd.snap(raw, { from, shift, alt });
      return { point: r.point, label: r.snap ? snapLabel(r) : null };
    },
    pick: (p) => pd.hit(p),
    owned: () => pd.items().map((d) => d.id),
    selected: () => pd.mine(),
  };
}

/** Hostitel kreslení 2D kresby na papíře (mm papíru, délky na desetiny mm). */
export function paperDraftHost(pd: PaperDraft, kind: DraftToolKind): DraftHost {
  return {
    s: pd.s,
    owner: () => draftHostOwner(pd.coreOwner),
    px: (n) => pd.v.px(n),
    fine: true,
    toScreen: (p) => pd.v.toScreen(p),
    snap: (raw, from, prevDir, shift, alt, guidePoints) => {
      const textHeight = kind === 'text' ? NEW_TEXT_HEIGHT : undefined;
      const r = pd.snap(raw, { from, prevDir, shift, alt, guidePoints, ...(textHeight && { textHeight }) });
      return { point: r.point, label: r.snap ? snapLabel(r) : null, guides: r.guides };
    },
  };
}
