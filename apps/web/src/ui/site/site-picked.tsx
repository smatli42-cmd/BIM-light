// Info box situace: skupina vybraného čísla parcely (maketa SA1).
import { numberSizes, siteGraphics, siteNumbers, type Parcel, type View } from '@bim-light/core';
import { setLocalItems } from '../../session/local-items.ts';
import type { Session } from '../../session/session.ts';
import { Group, Row } from '../infopanel/parts.tsx';
import { cz } from '../terrain/parts.tsx';

/** Volby vedle sebe (maketa: Místo, Síla). */
export function Seg<T>(p: {
  label: string;
  value: T;
  list: readonly (readonly [T, string])[];
  testid: string;
  set: (v: T) => void;
}) {
  return (
    <div class="ib5-row">
      <span>{p.label}</span>
      <div class="tw-seg" role="radiogroup" aria-label={p.label}>
        {p.list.map(([v, text]) => (
          <button
            type="button"
            role="radio"
            key={text}
            aria-checked={v === p.value}
            data-testid={`${p.testid}-${text.replace(/\s?%/, '')}`}
            onClick={() => v !== p.value && p.set(v)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const SIZES = [1.5, 1.8, 2, 2.5, 3, 3.5, 5] as const;

export function NumberPart({ s, v, p }: { s: Session; v: View; p: Parcel }) {
  const moved = !!v.sitePlan?.numbers[p.id];
  const n = siteNumbers(s.model, v).shown.find((x) => x.parcel.id === p.id);
  const subject = p.role === 'subject';
  const now = numberSizes(siteGraphics(s.model, v))[subject ? 'subject' : 'normal'];
  const set = (own: boolean) =>
    s.run('situace.moveNumber', { viewId: v.id, parcelId: p.id, at: own && n ? n.at : null });
  return (
    <Group s={s} k="sit-cislo" icon="status-tag" title={`Číslo parcely ${p.number}`} sum="vybráno v kresbě">
      <Seg
        label="Místo"
        testid="number-place"
        value={moved}
        list={[
          [false, 'původní'],
          [true, 'ruční'],
        ]}
        set={set}
      />
      <Row label="Velikost">
        <select
          data-testid="number-size"
          title={subject ? 'Čísla řešených pozemků v tomto pohledu' : 'Všechna čísla v tomto pohledu'}
          value={String(now)}
          onChange={(e) =>
            setLocalItems(s, {
              [subject ? 'site.subjectNumber' : 'site.number']: {
                options: { size: Number(e.currentTarget.value) },
              },
            })
          }
        >
          {[...new Set([...SIZES, now])]
            .sort((a, b) => a - b)
            .map((mm) => (
              <option key={mm} value={String(mm)}>
                {cz(mm, mm % 1 ? 1 : 0)} mm
              </option>
            ))}
        </select>
      </Row>
      {!n && <p class="tw-hint">Číslo se v tomto měřítku nevejde. Zvětši měřítko, nebo ho zmenši.</p>}
    </Group>
  );
}
