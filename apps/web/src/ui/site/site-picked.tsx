// Info box situace: skupiny vybraného čísla parcely a vybraného podkladu (maketa SA1, SA2).
import {
  backdropName,
  imageOfBackdrop,
  numberSizes,
  pixelOf,
  siteGraphics,
  siteNumbers,
  type Backdrop,
  type Parcel,
  type View,
} from '@bim-light/core';
import { setLocalItems } from '../../session/local-items.ts';
import type { Session } from '../../session/session.ts';
import { Group, Row } from '../infopanel/parts.tsx';
import { Button } from '../kit/Button.tsx';
import { cz } from '../terrain/parts.tsx';
import { setBackdrop, sourceOf } from './BackdropList.tsx';
import { dayText } from './check.ts';

/** Volby vedle sebe (maketa: Místo, Síla). */
function Seg<T>(p: {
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

const STRENGTHS = [30, 60, 100] as const;

export function BackdropPart({ s, v, b }: { s: Session; v: View; b: Backdrop }) {
  const i = imageOfBackdrop(s.model, b.id);
  const pixel = i ? `, ${cz(pixelOf(i) * 100, pixelOf(i) < 0.2 ? 1 : 0)} cm na bod` : '';
  const from = i ? (i.origin === 'cuzk' ? 'ČÚZK' : 'vlastní obrázek') : sourceOf(s.model, b.id);
  const day = i?.fetched ?? s.model.site?.parcels.find((p) => p.fetched)?.fetched;
  const casing = siteGraphics(s.model, v).item('site.casing') !== null;
  return (
    <Group
      s={s}
      k="sit-podklad"
      icon="brush"
      title={backdropName(b.id)}
      sum={`${from}${pixel}${day ? `, ${i ? day.slice(0, 4) : dayText(day)}` : ''}`}
    >
      <Seg
        label="Síla"
        testid="backdrop-strength"
        value={b.strength}
        list={STRENGTHS.map((x) => [x, `${x} %`] as const)}
        set={(strength) => setBackdrop(s, v, b.id, { strength })}
      />
      {i && (
        <Row label="Čáry na něm">
          <select
            data-testid="backdrop-casing"
            value={casing ? 'on' : 'off'}
            onChange={(e) => setLocalItems(s, { 'site.casing': { visible: e.currentTarget.value === 'on' } })}
          >
            <option value="on">bílý lem</option>
            <option value="off">bez lemu</option>
          </select>
        </Row>
      )}
      <Button
        small
        testid="backdrop-remove"
        title="Smaže podklad ze všech pohledů; Ctrl+Z ho vrátí"
        onClick={() => s.run('site.removeBackdrop', { backdropId: i ? b.id : 'parcels' })}
      >
        {i ? 'Odebrat z projektu' : 'Odebrat parcely z projektu'}
      </Button>
    </Group>
  );
}
