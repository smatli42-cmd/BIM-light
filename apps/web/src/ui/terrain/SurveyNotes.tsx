// Hlášení průvodce o přečteném souboru (maketa PR2, DX1): pořadí a jednotky, zkrácené výšky a souřadnice, vynechané body.
import { cz, Meters, Note } from './parts.tsx';
import { bodu, count } from './survey-answers.ts';
import type { SurveyWork } from './survey-work.ts';

const ORDERS = { yx: 'Y, X', xy: 'X, Y' } as const;

export function ReadNotes({ w }: { w: SurveyWork }) {
  const { result } = w;
  if (!result) return null;
  const { facts, ask } = result;
  const zero = w.points.filter((p) => p.issue === 'missing' && p.text).length;
  const { placing } = facts;
  if (ask === 'columns')
    return (
      <Note kind="bad" icon="tpl-warn">
        <b>Souřadnice jsem nepoznal.</b> Vyber v hlavičce sloupců, kde je Y a kde X.
      </Note>
    );
  return (
    <>
      {ask === 'shift' && <ShiftAsk w={w} />}
      {ask === 'place' && (
        <Note kind="bad" icon="tpl-warn">
          <b>Body by ležely mimo republiku.</b> Zkontroluj, který sloupec je Y a který X.
        </Note>
      )}
      {placing && !ask && (
        <>
          <Note kind="ok" icon="tpl-ok">
            <b>Pořadí {ORDERS[placing.order]}.</b> V celé republice je X větší než Y, takže se nedá splést.
          </Note>
          <Note kind="ok" icon="tpl-ok">
            <b>{placing.unit === 1 ? 'Metry.' : placing.unit === 0.001 ? 'Milimetry.' : 'Centimetry.'}</b> Podle
            velikosti čísel.
          </Note>
        </>
      )}
      {w.points.some((p) => /^0/.test(p.no)) && (
        <Note kind="ok" icon="tpl-ok">
          <b>Čísla bodů</b> čtu jako text i s nulami na začátku.
        </Note>
      )}
      {zero > 0 && (
        <Note kind="warn" icon="tpl-warn">
          <b>{bodu(zero)} {zero === 1 ? 'má' : zero < 5 ? 'mají' : 'má'} výšku 0,00.</b> V seznamu zůstane, terén
          z něj nepočítám.
        </Note>
      )}
      <BaseNote w={w} />
      {facts.outside > 0 && (
        <Note kind="warn" icon="tpl-warn">
          <b>{bodu(facts.outside)} leží jinde</b> než ostatní, dál než 2 km. Vynechal jsem je.
        </Note>
      )}
      {facts.unread > 0 && (
        <Note icon="info">
          {count(facts.unread, 'řádek bodem není', 'řádky bodem nejsou', 'řádků bodem není')} (záhlaví, poznámky).
        </Note>
      )}
      {facts.thinned > 0 && (
        <Note icon="info">
          Bodů je hodně, {cz(facts.thinned, 0)} jsem vynechal. Terén se tím změní nejvýš o 2 cm.
        </Note>
      )}
    </>
  );
} // prettier-ignore

/** Zrcadlený výkres (navrh-teren T2 6). */
export function MirrorNote({ w }: { w: SurveyWork }) {
  if (!w.result?.facts.placing?.mirrored) return null;
  return (
    <Note kind="warn" icon="tpl-warn">
      <b data-testid="survey-mirrored">Výkres je zrcadlený.</b> Poznal jsem to podle souřadnic a terén
      srovnal. Kresba tady zůstává, jak je v souboru.
    </Note>
  );
}

/** Zkrácené výšky: kolik se přičetlo, nebo otázka. */
export function BaseNote({ w }: { w: SurveyWork }) {
  const r = w.result;
  if (!r || (!r.facts.base && r.ask !== 'base' && r.reading.base === undefined)) return null;
  const p = r.points.find((q) => q.text && q.z !== null && !q.issue);
  return (
    <>
      {r.ask === 'base' ? (
        <Note kind="warn" icon="tpl-warn">
          <b>Výšky jsou zkrácené</b> a bez okolí z ČÚZK nevím o kolik. Stáhni okolí, nebo to napiš.
        </Note>
      ) : (
        <Note kind="ok" icon="tpl-ok">
          <b>Výšky jsou bez stovek:</b> {p?.text} je {cz(p?.z ?? 0, 2)}. Doplnil jsem {cz(r.facts.base, 0)} m
          {r.reading.base === undefined ? ', tak to sedí na ČÚZK' : ''}.
        </Note>
      )}
      <label class="tw-row">
        <span>Přičíst</span>
        <Meters value={r.facts.base} digits={0} testid="survey-base" label="Kolik metrů přičíst k výškám" set={(m) => w.setBase(m)} />
      </label>
    </>
  );
} // prettier-ignore

/** Místní nebo zkrácené souřadnice: kolik k nim přičíst. */
export function ShiftAsk({ w }: { w: SurveyWork }) {
  const [y, x] = w.result?.reading.shift ?? [0, 0];
  return (
    <>
      <Note kind="warn" icon="tpl-warn">
        <b>Souřadnice nejsou celé S-JTSK.</b> Jsou zkrácené nebo místní. Zeptej se geodeta, kolik k nim přičíst.
      </Note>
      <label class="tw-row">
        <span>Přičíst k Y</span>
        <Meters value={y} digits={0} testid="survey-shift-y" label="Kolik přičíst k Y" set={(m) => w.setShift([m, x])} />
      </label>
      <label class="tw-row">
        <span>Přičíst k X</span>
        <Meters value={x} digits={0} testid="survey-shift-x" label="Kolik přičíst k X" set={(m) => w.setShift([y, m])} />
      </label>
    </>
  );
} // prettier-ignore
