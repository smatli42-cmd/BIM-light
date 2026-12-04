// Oznámení změn sezení (revize 58-1). Dva druhy: „stav“ = změnil se model, výběr, nástroj, volby nebo cokoli
// jiného, co ukazují panely a okna – překreslí se všechno; „kurzor“ = pohnul se jen kurzor nebo výřez
// aktivního okna (posun, zoom) – překreslí se jen aktivní plátno a to, co se kreslí u kurzoru (tracker,
// karta prvku, souřadnice a nápověda ve spodní liště). Panely, neaktivní okna a okno řezu na kurzoru
// nezávisí. V pochybnosti se oznamuje „stav“: zastaralé okno je horší chyba než pomalé.

export type ChangeKind = 'state' | 'cursor';
export type ChangeListener = (kind: ChangeKind) => void;

export class ChangeHub {
  /** Kolik oznámení druhu „stav“ už proběhlo (podle rozdílu se pozná, že se mezitím změnil stav). */
  states = 0;
  private readonly listeners = new Set<ChangeListener>();

  subscribe(fn: ChangeListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(kind: ChangeKind) {
    if (kind === 'state') this.states++;
    for (const fn of this.listeners) fn(kind);
  }
}
