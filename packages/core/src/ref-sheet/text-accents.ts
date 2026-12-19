// Diakritika z PDF (fronta-nalezu-2 PK-12): CAD vyvede háček, čárku nebo kroužek jako samostatný znak
// („PU˚DORYS“) nebo jako samostatný text nad písmenem; název oblasti se pak rozpadl a druh pohledu se nenašel.
// Akcent se složí s písmenem před ním, jinak za ním – jen když vyjde české nebo slovenské písmeno.
import type { RawText } from './types.ts';

/** Samostatné (mezerové) akcenty → kombinující znaky Unicode. */
const ACCENTS: Readonly<Record<string, string>> = {
  '\u00B4': '\u0301',
  '\u02CA': '\u0301',
  '\u02C7': '\u030C',
  '\u02DA': '\u030A',
  '\u00A8': '\u0308',
  '\u02DD': '\u030B',
  '\u02C6': '\u0302',
};

/** Písmena, která složením vzniknout smějí (jinak by se akcent mohl přilepit ke špatnému sousedovi). */
const LETTERS = new Set([...'áéíóúýčďěňřšťžůäôĺľŕöüőűÁÉÍÓÚÝČĎĚŇŘŠŤŽŮÄÔĹĽŔÖÜŐŰ']);

const isMark = (c: string) => c in ACCENTS || /\p{M}/u.test(c);
const combining = (c: string) => ACCENTS[c] ?? c;

/** Písmeno s akcentem, nebo null, když nevznikne povolené písmeno. */
function compose(letter: string | undefined, mark: string): string | null {
  if (!letter || !/\p{L}/u.test(letter)) return null;
  const c = (letter + combining(mark)).normalize('NFC');
  return LETTERS.has(c) ? c : null;
}

/** Složí oddělené akcenty v řetězci s písmenem před nimi (jinak za nimi); ostatní znaky nechá. */
export function composeAccents(str: string): string {
  const cs = [...str.normalize('NFC')];
  const out: string[] = [];
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i] as string;
    if (!isMark(c)) {
      out.push(c);
      continue;
    }
    const before = compose(out[out.length - 1], c);
    if (before) {
      out[out.length - 1] = before;
      continue;
    }
    const after = compose(cs[i + 1], c);
    if (after) {
      out.push(after);
      i++;
    } else out.push(c);
  }
  return out.join('');
}

const onlyMarks = (t: RawText) => {
  const s = t.str.trim();
  return s.length > 0 && [...s].every(isMark);
};

/** Index znaku textu, nad kterým akcent leží (po směru textu, napříč do 1,5 výšky); −1 = žádný. */
function charUnder(host: RawText, mark: RawText): number {
  const a = (host.angle * Math.PI) / 180;
  const u = { x: Math.cos(a), y: Math.sin(a) };
  const d = { x: mark.at.x - host.at.x, y: mark.at.y - host.at.y };
  const along = d.x * u.x + d.y * u.y + mark.width / 2;
  const across = -d.x * u.y + d.y * u.x;
  const n = [...host.str].length;
  if (!n || host.width <= 0 || along < 0 || along > host.width) return -1;
  if (across < -0.3 * host.height || across > 1.5 * host.height) return -1;
  return Math.min(n - 1, Math.floor(along / (host.width / n)));
}

/** Připojí samostatné akcenty k písmenům pod nimi a složí akcenty v řetězcích; fixed = počet opravených textů. */
export function fixAccents(texts: readonly RawText[]): { texts: RawText[]; fixed: number } {
  const hosts = texts.filter((t) => !onlyMarks(t)).map((t) => ({ ...t, chars: [...t.str] }));
  let fixed = 0;
  for (const m of texts.filter(onlyMarks)) {
    const hit = hosts
      .map((h) => ({ h, i: charUnder(h, m) }))
      .find((x) => x.i >= 0 && compose(x.h.chars[x.i], m.str.trim()) !== null);
    if (!hit) hosts.push({ ...m, chars: [...m.str] });
    else hit.h.chars[hit.i] = compose(hit.h.chars[hit.i], m.str.trim()) as string;
  }
  const out = hosts.map(({ chars, ...t }) => {
    const str = composeAccents(chars.join(''));
    if (str !== t.str) fixed++;
    return { ...t, str };
  });
  return { texts: out, fixed };
}
