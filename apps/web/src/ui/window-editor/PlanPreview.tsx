// Náhled půdorysné značky v editoru okna (pokyn uživatele 2026-12-10): okno v kusu zateplené stěny
// nakreslené jádrem stejně jako výkres (windowPlanPreviewSvg) – mění se s typem, otevíráním, parapety,
// přesahem zateplení a bezrámovým oknem. Vně nahoře, uvnitř dole. Jen čtení jádra.
import { windowPlanPreviewSvg, type WindowType } from '@bim-light/core';
import { useMemo } from 'preact/hooks';
import type { Session } from '../../session/session.ts';

const WIDTH_PX = 900;

/** Styl náhledu: z předvolby Projekt (křídla, parapety, klička – i přejmenovaný), jinak styl aktivního pohledu. */
function styleOf(s: Session): string {
  const projekt = Object.values(s.model.display.styles).find((x) => x.presetOf === 'project');
  return projekt?.id ?? s.view.styleId;
}

export function PlanPreview({ s, t }: { s: Session; t: WindowType }) {
  const display = s.model.display;
  const styleId = styleOf(s);
  const out = useMemo(() => windowPlanPreviewSvg(t, WIDTH_PX, { display, styleId }), [t, display, styleId]);
  return (
    <div class="we-plan" data-testid="window-plan-preview">
      <span class="we-plan-side">{t.roof ? 'hřeben' : 'vně'}</span>
      {typeof out === 'string' ? (
        <p class="hint">{out}</p>
      ) : (
        <div class="we-plan-svg" dangerouslySetInnerHTML={{ __html: out.svg }} />
      )}
      <span class="we-plan-side">
        {t.roof ? 'okap · střešní okno ve střeše 35°' : 'uvnitř · půdorysná značka'}
      </span>
    </div>
  );
}
