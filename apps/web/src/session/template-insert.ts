// Klik na kótu míry v kresbě, když se právě píše vzorec, vloží jméno míry do pole (maketa S1). Pole se tu při psaní
// přihlásí; kresba se ptá jen, jestli někdo píše.
let target: ((key: string) => void) | null = null;

/** Přihlásí psané pole; vrací odhlášení. */
export function setInsertTarget(fn: (key: string) => void): () => void {
  target = fn;
  return () => {
    if (target === fn) target = null;
  };
}

export const insertTarget = () => target;
