// Příkazový řádek Editoru 2D (ED2, návrh Editor 2D -2, příklad 3): píšeš zkratku (`O`, `F`, `PL`…), Enter
// nebo mezerník ji spustí, prázdný Enter / mezerník zopakuje poslední příkaz (AutoCAD). Výzva je nápověda
// nástroje rozdělená na text a volby v hranatých závorkách; volby se dají kliknout. `<10>` = výchozí hodnota
// pole (paměť nástroje), kterou Enter převezme.
import type { TrackerField } from '../types.ts';
import { resolveAlias, type AliasTarget } from './aliases.ts';

export interface PromptOption {
  /** Písmeno volby (klávesa). */
  readonly key: string;
  readonly label: string;
  readonly on: boolean;
}

export interface Prompt {
  readonly text: string;
  readonly options: readonly PromptOption[];
}

/** Výzva z nápovědy nástroje „Text [B = bodem, K = řetězová (zapnuto)]“ a z trackeru (výchozí hodnoty). */
export function promptOf(hint: string | null, tracker: readonly TrackerField[] | null): Prompt {
  const h = hint ?? '';
  const m = /^(.*?)\s*\[([^\]]*)\]\s*$/.exec(h);
  const text = (m ? m[1] : h) ?? '';
  const options = m?.[2] ? parseOptions(m[2]) : [];
  const fields = (tracker ?? [])
    .filter((f) => f.value !== '–')
    .map((f) => `${f.label} <${f.value.replace('▏', '')}>`);
  return { text: [text, ...fields].filter(Boolean).join(' · '), options };
}

function parseOptions(s: string): PromptOption[] {
  return s.split(',').flatMap((part) => {
    const m = /^\s*([A-ZÁ-Ž0-9])\s*=\s*(.+?)\s*$/i.exec(part);
    if (!m?.[1] || !m[2]) return [];
    const on = /\(zapnuto\)$/.test(m[2]);
    return [{ key: m[1], label: m[2].replace(/\s*\(zapnuto\)$/, ''), on }];
  });
}

/** Výsledek odeslání řádku. */
export type Submit =
  | { readonly kind: 'run'; readonly target: AliasTarget }
  | { readonly kind: 'unknown'; readonly text: string }
  | { readonly kind: 'none' };

export class CommandLine {
  buffer = '';
  /** Poslední spuštěné příkazy (nejnovější na konci), do výpisu nad řádkem. */
  readonly history: string[] = [];
  private last: AliasTarget | null = null;

  type(ch: string) {
    this.buffer += ch;
  }

  back(): boolean {
    if (!this.buffer) return false;
    this.buffer = this.buffer.slice(0, -1);
    return true;
  }

  clear(): boolean {
    const had = !!this.buffer;
    this.buffer = '';
    return had;
  }

  /** Enter / mezerník: spustí zkratku z řádku, prázdný řádek zopakuje poslední příkaz. */
  submit(): Submit {
    const text = this.buffer.trim();
    this.buffer = '';
    if (!text) return this.last ? this.run(this.last, '') : { kind: 'none' };
    const target = resolveAlias(text);
    if (!target) {
      this.log(`${text.toUpperCase()}: neznámý příkaz`);
      return { kind: 'unknown', text };
    }
    return this.run(target, text);
  }

  /** Zápis do výpisu (spuštěný příkaz, kliknutý nástroj). */
  log(line: string) {
    this.history.push(line);
    if (this.history.length > 50) this.history.shift();
  }

  /** Nástroj spuštěný tlačítkem: zapamatovat pro opakování mezerníkem. */
  remember(target: AliasTarget) {
    this.last = target;
  }

  private run(target: AliasTarget, text: string): Submit {
    this.last = target;
    this.log(text ? `${text.toUpperCase()} → ${target.label}` : `↻ ${target.label}`);
    return { kind: 'run', target };
  }
}
