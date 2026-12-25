// Otázky k nejasným bodům zaměření a nabízené odpovědi (navrh-teren 3.2, maketa DX2): stejné v průvodci i v info boxu.
import { typoFix, type PointIssue, type SurveyPoint } from '@bim-light/core';
import { cz } from './parts.tsx';

export type Answer =
  | { readonly kind: 'height'; readonly z: number; readonly label: string }
  | { readonly kind: 'write' | 'accept' | 'exclude'; readonly label: string };

export interface Question {
  readonly title: string;
  readonly detail: string;
  readonly ask: string;
  readonly answers: readonly Answer[];
  readonly hint: string;
}

const m2 = (v: number) => cz(v, 2);
const own = (p: SurveyPoint) => p.text ?? (p.z === null ? '' : m2(p.z));
const WRITE: Answer = { kind: 'write', label: 'Zapsat' };
const SKIP: Answer = { kind: 'exclude', label: 'Vynechat' };
const height = (z: number): Answer => ({ kind: 'height', z, label: m2(z) });
const name = (p: SurveyPoint) => (p.no ? `Bod ${p.no}` : 'Bod bez čísla');
/** Kód od geodeta napoví, co bod je. */
const codeText = (p: SurveyPoint) => (p.code ? `, kód ${p.code}` : '');
const nearText = (p: SurveyPoint) => (p.near === undefined ? '' : `Okolní body mají kolem ${m2(p.near)}. `);

const two = (p: SurveyPoint) => [p.z, p.other?.z].flatMap((z) => (z === null || z === undefined ? [] : [height(z)])); // prettier-ignore

const ASK: Readonly<Record<PointIssue, (p: SurveyPoint) => Question>> = {
  two: (p) => ({
    title: `${name(p)}: dva texty`,
    detail: `${own(p)} a ${p.other?.text ?? ''}`,
    ask: 'Která výška platí?',
    answers: [...two(p), SKIP],
    hint: 'Mohou platit obě: hlava a pata zídky. Pak zvol u hrany „zídka“.',
  }),
  same: (p) => ({
    title: `${name(p)}: dva body na jednom místě`,
    detail: `${own(p)} a ${p.other?.text ?? ''}`,
    ask: 'Která výška platí?',
    answers: [...two(p), SKIP],
    hint: 'V souboru leží dva body na sobě a každý má jinou výšku.',
  }),
  missing: (p) => ({
    title: `${name(p)}: bez výšky`,
    detail: `${p.text ? `v souboru je ${p.text}` : 'v okolí není volný text'}${codeText(p)}`,
    ask: 'Co s ním?',
    answers: [WRITE, SKIP],
    hint: `${nearText(p)}Číslo sám nedoplním.`,
  }),
  suspect: (p) => {
    const fix = typoFix(p);
    const by = fix === null ? 0 : Math.round(Math.abs((p.z ?? 0) - fix));
    return {
      title: `${name(p)}: nesedí k sousedům`,
      detail: `${m2(p.z ?? 0)}${p.near === undefined ? '' : `, sousedé ${m2(p.near)}`}${codeText(p)}`,
      ask: fix === null ? 'Platí tahle výška?' : `Nejspíš překlep o ${by} m`,
      answers: [...(fix === null ? [] : [height(fix)]), height(p.z ?? 0), ...(fix === null ? [WRITE] : []), SKIP], // prettier-ignore
      hint: 'Může jít i o střechu, šachtu nebo výkop. Rozhodneš ty.',
    };
  },
  orphan: (p) => ({
    title: `Text ${own(p)} bez bodu`,
    detail: 'nejbližší bod má svou výšku',
    ask: 'Je to výška?',
    answers: [
      { kind: 'accept', label: 'Bod sem' },
      { kind: 'exclude', label: 'Není výška' },
    ],
    hint: 'Bod by vznikl tam, kde u ostatních textů leží jejich bod.',
  }),
  moved: (p) => ({
    title: `${name(p)}: odsunutý text`,
    detail: `${own(p)} leží jinde než u ostatních`,
    ask: 'Patří k bodu?',
    answers: [{ kind: 'accept', label: `Ano, ${m2(p.z ?? 0)}` }, WRITE, SKIP],
    hint: 'Vzal jsem nejbližší volný text.',
  }),
};

export const questionOf = (p: SurveyPoint): Question => ASK[p.issue ?? 'suspect'](p);

/** Jak bod dopadl, do seznamu. */
export function outcomeOf(p: SurveyPoint): string {
  if (p.state === 'waiting') return 'čeká';
  if (p.state === 'excluded') return p.issue === 'orphan' ? '✓ není výška' : '✓ vynechán';
  return p.z === null ? 'čeká' : `✓ ${m2(p.z)}`;
}

/** Slovo za číslem: 1 bod, 3 body, 5 bodů. */
export const count = (n: number, one: string, few: string, many: string) =>
  `${cz(n, 0)} ${n === 1 ? one : n > 1 && n < 5 ? few : many}`;
export const bodu = (n: number) => count(n, 'bod', 'body', 'bodů');
export const signed = (v: number, d = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${cz(Math.abs(v), d)}`;
