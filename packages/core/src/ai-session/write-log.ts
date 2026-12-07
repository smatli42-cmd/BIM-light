// Záznam zápisů sezení AI (etapa K6): příkaz, parametry a id, která při něm vznikla. Okno AI v aplikaci
// pracuje na kopii modelu a po Potvrdit zápisy přehraje do editoru aplikace (replay.ts) – stejnými příkazy
// registru (základ 6) a se stejnými id, takže výsledek je přesně náhled. Zápisy nanečisto (dryRun) se
// nezaznamenávají; Zpět a zahozená dávka záznam zkrátí stejně jako historii.

export interface AiWrite {
  readonly name: string;
  readonly params: Readonly<Record<string, unknown>>;
  /** Id vydaná během příkazu (nové prvky i navázané přepočty), v pořadí. */
  readonly ids: readonly string[];
}

export class WriteLog {
  /** Skupina = jeden krok historie sezení (zápis, nebo celá potvrzená dávka). */
  private groups: AiWrite[][] = [];
  private open: AiWrite[] | null = null;

  add(w: AiWrite) {
    if (this.open) this.open.push(w);
    else this.groups.push([w]);
  }

  begin() {
    this.open = [];
  }

  /** Dávka se sloučila do jednoho kroku (prázdná dávka krok nevytvoří). */
  commit() {
    if (this.open?.length) this.groups.push(this.open);
    this.open = null;
  }

  rollback() {
    this.open = null;
  }

  /** Krok zpět v sezení = poslední skupina zápisů pryč. */
  undo() {
    this.groups.pop();
  }

  get writes(): AiWrite[] {
    return [...this.groups.flat(), ...(this.open ?? [])];
  }
}
