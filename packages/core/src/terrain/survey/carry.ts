// Rozhodnutí uživatele při Načíst znovu (navrh-teren T1c 13): opravené, potvrzené a vyřazené body se přenesou podle
// čísla bodu, jinak podle polohy.
import type { SurveyPoint } from '../survey-types.ts';

const key = (p: SurveyPoint) => `${Math.round(p.e * 20)} ${Math.round(p.n * 20)}`;
const place = (p: SurveyPoint) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => `${Math.round(p.e * 20) + i} ${Math.round(p.n * 20) + j}`)); // prettier-ignore

function carried(p: SurveyPoint, old: SurveyPoint): SurveyPoint {
  const { issue: _i, state: _s, ...plain } = p;
  if (old.state === 'excluded') return { ...p, state: 'excluded', checked: true };
  if (old.from !== 'manual') {
    // Ze dvou výšek platí tatáž z dvojice, i když geodet čísla změnil.
    if (old.other && p.other) return { ...plain, z: old.z === old.other.z ? p.other.z : p.z, checked: true };
    // Potvrzená výška platí, dokud ji geodet v souboru nezmění.
    if (old.text !== p.text) return p;
  }
  return { ...plain, z: old.z, from: old.from, checked: true };
}

export function carryOver(fresh: readonly SurveyPoint[], old: readonly SurveyPoint[]): SurveyPoint[] {
  const decided = old.filter((p) => p.checked);
  if (!decided.length) return [...fresh];
  const byNo = new Map(decided.filter((p) => p.no).map((p) => [p.no, p]));
  const at = new Map(decided.map((p) => [key(p), p]));
  const used = new Set<SurveyPoint>();
  const out = fresh.map((p) => {
    const same = byNo.get(p.no);
    const hit =
      same && Math.hypot(same.e - p.e, same.n - p.n) < 1
        ? same
        : place(p)
            .map((k) => at.get(k))
            .find((q) => q && (!q.no || !p.no || q.no === p.no));
    if (!hit) return p;
    used.add(hit);
    return carried(p, hit);
  });
  // Bod, který uživatel založil z volného textu, soubor sám nemá.
  const made = decided.filter((p) => !used.has(p) && p.issue === undefined && p.from === 'manual' && !p.no && p.state !== 'excluded'); // prettier-ignore
  return [...out, ...made];
}
