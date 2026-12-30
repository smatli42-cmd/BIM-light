// Desetinná čárka v číselných polích (type="number"). Prohlížeč v češtině ji bere sám, v angličtině ji mlčky zahodí
// a z „2,5“ zapíše 25. Pozná se to podle toho, že po čárce nepřijde událost vstupu: pak se napíše tečka.

const isNumber = (t: EventTarget | null): t is HTMLInputElement =>
  (t as HTMLInputElement | null)?.tagName === 'INPUT' && (t as HTMLInputElement).type === 'number';

/** Hlídá psaní čárky do číselných polí (jednou při startu). */
export function watchDecimalComma(doc: Document) {
  let waiting: HTMLInputElement | null = null;
  const settle = () => {
    const el = waiting;
    waiting = null;
    if (el && doc.activeElement === el) doc.execCommand('insertText', false, '.');
  };
  const before = (e: InputEvent) => {
    if (e.inputType !== 'insertText' || e.data !== ',' || !isNumber(e.target)) return;
    waiting = e.target;
    setTimeout(settle);
  };
  doc.addEventListener('beforeinput', before, true);
  doc.addEventListener('input', () => void (waiting = null), true);
  // Rychlé psaní: další klávesa nečeká na časovač.
  doc.addEventListener('keydown', () => waiting && settle(), true);
}
