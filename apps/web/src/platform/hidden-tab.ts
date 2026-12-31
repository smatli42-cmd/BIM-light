// Skrytá záložka (přepnutá, zakrytá jiným oknem): prohlížeč na ní nevykresluje (requestAnimationFrame nepřijde) a časovače
// zdrží na sekundu, po pěti minutách na minutu i déle. Zprávy ale chodí hned, proto se tady čeká zprávou kanálu.
// Potřebuje to most k AI: uživatel mívá vpředu okno Claude Code a program je za ním (hlášení z praxe 2026-12-31).
import { options } from 'preact';

/** Nejdelší čekání na snímek obrazovky před efekty (jako v Preactu). */
const FRAME_MS = 35;

const hidden = () => globalThis.document?.visibilityState === 'hidden';

/** Spustí `fn` v příštím kole událostí bez časovače. */
function post(fn: () => void) {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    fn();
  };
  port2.postMessage(null);
}

/** Pauza aspoň `ms` ve viditelné záložce; ve skryté jen pustí ostatní práci a pokračuje hned. */
export const pause = (ms: number) =>
  new Promise<void>((resolve) => (hidden() ? post(resolve) : setTimeout(resolve, ms)));

/** Po snímku obrazovky, nejpozději za FRAME_MS (stejně jako Preact sám). */
function afterFrame(fn: () => void) {
  const run = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    setTimeout(fn);
  };
  const timer = setTimeout(run, FRAME_MS);
  const frame = requestAnimationFrame(run);
}

/** Efekty rozhraní (vznik plátna, stavba 3D) proběhnou hned i na skryté záložce, nečekají na zdržený časovač. */
export function runEffectsWhenHidden() {
  options.requestAnimationFrame = (fn) => (hidden() ? post(fn) : afterFrame(fn));
}
