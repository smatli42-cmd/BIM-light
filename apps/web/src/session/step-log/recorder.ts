// Zapisovač kroků (docs/STAV-odolnost.md): posledních 50 kroků se píše do úložiště prohlížeče před spuštěním kroku,
// takže zůstanou i po tvrdém pádu stránky. Zápis je jeden text do 10 KB; co se nezměnilo, se znovu nepřevádí.
// Hodiny, paměť a úložiště dostane zvenku, prohlížeč nezná.
import { LOG_STEPS, type LogEvent, type LogStep, type StepFrom, type StepLog } from '@bim-light/core';

type Draft<T> = { -readonly [K in keyof T]: T[K] };

export interface RecorderParts {
  readonly run: string;
  readonly build: string;
  /** Čas od 1970 a přesné hodiny pro trvání (ms). */
  readonly now: () => number;
  readonly clock: () => number;
  readonly memory: () => number | undefined;
  /** Uloží záznam; nesmí vyhodit výjimku. */
  readonly save: (text: string) => void;
}

/** Kde se krok stal: druh pohledu, počet záznamů modelu. */
export interface StepPlace {
  readonly view?: string;
  readonly items?: number;
}

export interface StepStart extends StepPlace {
  readonly name: string;
  readonly from: StepFrom;
}

const MAX_EVENTS = 20;
/** Dotaz rozhraní se zapíše, až když trval aspoň tolik (ms): kreslení jich dělá stovky. */
export const SLOW_QUERY_MS = 200;

const round = (ms: number) => Math.round(ms);

export class StepRecorder {
  private steps: Draft<LogStep>[] = [];
  private texts: string[] = [];
  private events: LogEvent[] = [];
  private readonly head: Draft<Omit<StepLog, 'steps' | 'events'>>;
  private ready = false;

  constructor(private readonly p: RecorderParts) {
    const at = p.now();
    this.head = { v: 1, run: p.run, build: p.build, started: at, beat: at };
  }

  /** Od teď se ukládá (stránka už drží zámek běhu, jiná karta ji nepovažuje za spadlou). */
  open() {
    this.ready = true;
    this.beat();
  }

  /** Začátek kroku: zapíše se hned. Vrácená funkce krok ukončí; `drawing` = ještě se kreslí. */
  start(s: StepStart): (ok: boolean, drawing?: boolean) => () => void {
    this.settle();
    const step = this.push({ ...this.stamp(s), state: 'běží' });
    const from = this.p.clock();
    this.save();
    return (ok, drawing = false) => {
      const end = this.p.clock();
      step.ms = round(end - from);
      if (!ok) step.failed = true;
      if (drawing) step.state = 'kreslí';
      else delete step.state;
      this.refresh(step);
      this.save();
      return () => this.drawn(step, end);
    };
  }

  private drawn(step: Draft<LogStep>, end: number) {
    if (step.state !== 'kreslí') return;
    delete step.state;
    step.drawMs = round(this.p.clock() - end);
    this.refresh(step);
    this.save();
  }

  /** Hotový krok, o kterém se ví až zpětně (pomalý dotaz rozhraní). Při kreslení patří před krok, který se kreslí. */
  done(s: StepStart, ms: number) {
    const step = this.stamp(s);
    this.push({ ...step, at: step.at - round(ms), ms: round(ms) }, this.steps.at(-1)?.state === 'kreslí');
    this.save();
  }

  /** Náhled při tažení: celá řada stejných náhledů je jeden krok, trvání je nejdelší z nich. */
  preview(s: StepStart): () => void {
    const last = this.steps.at(-1);
    const same = last?.preview && last.name === s.name && last.from === s.from ? last : null;
    const step = same ?? this.push({ ...this.stamp(s), preview: true, count: 0, state: 'běží' });
    if (same) this.mark(same);
    const from = this.p.clock();
    this.save();
    return () => {
      const now = this.p.clock();
      step.count = (step.count ?? 0) + 1;
      step.ms = Math.max(step.ms ?? 0, round(now - from));
      delete step.state;
      this.refresh(step);
      this.save();
    };
  }

  event(e: LogEvent) {
    this.events = [...this.events, e].slice(-MAX_EVENTS);
    this.save();
  }

  /** Stránka běží; kolik má paměti. */
  beat() {
    this.head.beat = this.p.now();
    Object.assign(this.head, this.mem());
    this.save();
  }

  setHidden(hidden: boolean) {
    this.head.hidden = hidden;
    this.beat();
  }

  /** Stránka se zavírá řádně / vrátila se z mezipaměti prohlížeče. */
  setClosed(closed: boolean) {
    this.head.closed = closed;
    this.beat();
  }

  log(): StepLog {
    return { ...this.head, steps: this.steps.map((x) => ({ ...x })), events: this.events };
  }

  private stamp(s: StepStart): Draft<LogStep> {
    const at = this.p.now();
    return { ...s, at, ...this.mem() };
  }

  private mem(): { mem?: number } {
    const mem = this.p.memory();
    return mem === undefined ? {} : { mem };
  }

  /** Uzavře kroky, které se nestihly dokreslit: program běží dál. */
  private settle() {
    for (const step of this.steps) {
      if (step.state !== 'kreslí') continue;
      delete step.state;
      this.refresh(step);
    }
  }

  /** Další náhled stejného tažení: zapíše se před výpočtem jako každý krok, aby zaseknuté tažení bylo poznat. */
  private mark(step: Draft<LogStep>) {
    step.state = 'běží';
    this.refresh(step);
  }

  private push(step: Draft<LogStep>, beforeLast = false) {
    const at = this.steps.length - (beforeLast ? 1 : 0);
    this.steps.splice(at, 0, step);
    this.texts.splice(at, 0, JSON.stringify(step));
    if (this.steps.length > LOG_STEPS) {
      this.steps.shift();
      this.texts.shift();
    }
    return step;
  }

  private refresh(step: Draft<LogStep>) {
    const i = this.steps.lastIndexOf(step);
    if (i >= 0) this.texts[i] = JSON.stringify(step);
  }

  private save() {
    if (!this.ready) return;
    const head = JSON.stringify(this.head).slice(0, -1);
    this.p.save(`${head},"events":${JSON.stringify(this.events)},"steps":[${this.texts.join(',')}]}`);
  }
}
