// Panel výběru › Dělicí čára (návrh ovládání výkresu obkladu VO1, dělení ploch D2): směr, poloha číslem od
// vazby (začátek / konec líce, podlaha / strop, nově ostění / osa otvoru, parapet / nadpraží – čára pak jde
// s otvorem), změna vazby a smazání; šikmá čára dva body číslem. Příkazy covering.moveDivider / removeDivider.
import {
  divisionFor,
  faceKey,
  faceRefOpenings,
  type Divider,
  type FreePoint,
  type Room,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { removeSelectedDivider } from './part-actions.ts';

type Opening = { id: string };

/** Volby vazby čáry: konce líce / podlaha a strop, pak ostění a osy otvorů (otvory číslované zleva). */
function fromOptions(dir: 'v' | 'h', openings: readonly Opening[]): [string, string][] {
  if (dir === 'v')
    return [
      ['start', 'od začátku líce'],
      ['end', 'od konce líce'],
      ...openings.flatMap((o, i): [string, string][] => [
        [`opening:${o.id}:left`, `od levého ostění otvoru ${i + 1}`],
        [`opening:${o.id}:axis`, `od osy otvoru ${i + 1}`],
        [`opening:${o.id}:right`, `od pravého ostění otvoru ${i + 1}`],
      ]),
    ];
  return [
    ['floor', 'od podlahy'],
    ['ceiling', 'od stropu'],
    ...openings.flatMap((o, i): [string, string][] => [
      [`sill:${o.id}`, `od parapetu otvoru ${i + 1}`],
      [`head:${o.id}`, `od nadpraží otvoru ${i + 1}`],
    ]),
  ];
}

/** Body šikmé čáry: vodorovně a výška, každá ve své vazbě. */
function FreePoints(p: { d: Divider; set: (pts: [FreePoint, FreePoint]) => void }) {
  const pts = p.d.pts;
  if (!pts) return null;
  const put = (i: number, axis: 'u' | 'v', value: number) => {
    const next = pts.map((x, k) => (k === i ? { ...x, [axis]: { ...x[axis], d: value } } : x));
    p.set(next as [FreePoint, FreePoint]);
  };
  return (
    <>
      {pts.map((x, i) => (
        <div class="ib-zone" key={i} title="Bod šikmé čáry: vodorovně od konce líce, výška od podlahy">
          <span>{i ? 'Konec' : 'Začátek'}</span>
          <NumberInput
            testid={`elevation-divider-p${i}-u`}
            value={Math.round(x.u.d)}
            onSet={(v) => put(i, 'u', v)}
          />
          <span>{x.u.from === 'end' ? 'od konce' : 'od začátku'}</span>
          <NumberInput
            testid={`elevation-divider-p${i}-v`}
            value={Math.round(x.v.d)}
            onSet={(v) => put(i, 'v', v)}
          />
          <span>výška</span>
        </div>
      ))}
    </>
  );
}

type Move = (patch: object) => void;

/** Poloha svislé / vodorovné čáry: číslo v mm a vazba (začátek, konec, otvor…). */
function AtInput({ d, openings, move }: { d: Divider; openings: readonly Opening[]; move: Move }) {
  return (
    <div class="ib-zone" title="Poloha čáry v mm od vazby; čára drží vzdálenost i po změně stěny nebo otvoru">
      <NumberInput testid="elevation-divider-d" value={Math.round(d.at.d)} onSet={(v) => move({ d: v })} />
      <span>mm</span>
      <select
        data-testid="elevation-divider-from"
        value={d.at.from}
        onChange={(e) => move({ from: e.currentTarget.value })}
        title="Vazba: odkud se poloha měří; změna vazby nechá čáru na místě"
      >
        {fromOptions(d.dir === 'h' ? 'h' : 'v', openings).map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function DividerProps({ s, r }: { s: Session; r: Room }) {
  const f = s.selection.face;
  const d = f?.divider
    ? divisionFor(r, f.wallId, f.side).dividers.find((x) => x.id === f.divider)
    : undefined;
  if (!f || !d) return null;
  const base = { roomId: r.id, surface: faceKey(f.wallId, f.side), dividerId: d.id };
  const move: Move = (patch) => s.run('covering.moveDivider', { ...base, ...patch });
  const dirName = d.dir === 'v' ? 'svislá' : d.dir === 'h' ? 'vodorovná' : 'šikmá';
  const openings = d.dir === 'free' ? [] : faceRefOpenings(s.model, r, f.wallId, f.side, d.run ?? 0);
  return (
    <div class="ib-face" data-testid="elevation-divider-props">
      <div class="ib-row">
        <strong>Dělicí čára {d.id}</strong>
        <span class="muted">{dirName}</span>
      </div>
      {d.dir === 'free' ? (
        <FreePoints d={d} set={(pts) => move({ pts })} />
      ) : (
        <AtInput d={d} openings={openings} move={move} />
      )}
      <div class="ib-row">
        <button
          data-testid="elevation-divider-delete"
          title="Smaže čáru (Delete); sousední díly se sloučí, větší vyhraje"
          onClick={() => removeSelectedDivider(s)}
        >
          Smazat čáru
        </button>
      </div>
    </div>
  );
}
