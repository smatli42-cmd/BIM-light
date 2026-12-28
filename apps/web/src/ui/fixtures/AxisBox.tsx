// Řádek s mírou na osu při vkládání předmětu – jediná část panelu, která se překresluje s kurzorem.
import { axisText } from '../../session/fixture-texts.ts';
import { fixtureTool } from '../../session/fixtures.ts';
import type { Session } from '../../session/session.ts';
import { useCursor } from '../use-session.ts';

/** Míra na osu, kterou nástroj píše; mění se s kurzorem. */
export function AxisBox({ s }: { s: Session }) {
  useCursor(s);
  const text = axisText(s.model, fixtureTool(s)?.now() ?? null, s.typed.len);
  return (
    <div class="fx-box" role="status" data-testid="fixture-axis">
      <b>{text ?? 'Osa od rohu'}</b>
      <span>{text ? 'Tab měří z druhé strany, Mezerník otočí.' : 'Ukáže se u stěny. Alt vloží volně.'}</span>
    </div>
  );
}
