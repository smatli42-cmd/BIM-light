// Vybraná patka (maketa N4): vazba na sloupek, výšky a výsledek. Každá změna je příkaz footing.update.
import {
  footingQuantities,
  groundLevel,
  postTitle,
  round2,
  totalQuantities,
  type FootingSolved,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { dec, Info, mixedTop, mm, MmField, sameValue, TopFields, type Update } from './fields.tsx';
import { common, Tick } from '../kit/mixed.tsx';

interface P {
  readonly s: Session;
  readonly list: readonly FootingSolved[];
  readonly update: Update;
}

const lower = (t: string) => t.charAt(0).toLocaleLowerCase('cs') + t.slice(1);

export function PostSection({ s, list, update }: P) {
  const first = list[0] as FootingSolved;
  const hosted = list.every((f) => f.footing.place.on === 'host');
  const angle = (f: FootingSolved) =>
    f.footing.place.on === 'point' ? f.footing.place.angle : f.values.angle;
  return (
    <Section title="Vazba na sloupek" info="Patka drží střed sloupku, jde s ním a natočí se s ním.">
      {list.length === 1 && (
        <Info
          label="Pod sloupkem"
          testid="footing-host"
          value={first.post ? lower(postTitle(s.model, first.post)) : 'samostatná patka'}
        />
      )}
      <label class="check">
        <Tick
          testid="footing-follow"
          checked={common(list, (f) => f.footing.place.on === 'host')}
          on={(followWall) => update({ followWall })}
        />
        Jde se sloupkem
      </label>
      {hosted && (
        <div class="ft-two">
          <MmField
            label="Odsazení X"
            testid="footing-offset"
            title="Ve směru šířky průřezu sloupku (mm)"
            value={sameValue(list.map((f) => f.values.offset))}
            onSet={(offset) => update({ offset: offset ?? 0 })}
          />
          <MmField
            label="Odsazení Y"
            testid="footing-offset-y"
            title="Napříč šířce průřezu sloupku (mm)"
            value={sameValue(list.map((f) => f.values.offsetY))}
            onSet={(offsetY) => update({ offsetY: offsetY ?? 0 })}
          />
        </div>
      )}
      <MmField
        label="Natočení (°)"
        testid="footing-angle"
        value={sameValue(list.map(angle))}
        onSet={(v) => update({ angle: v ?? 0 })}
      />
    </Section>
  );
}

export function PadLevels({ s, list, update }: P) {
  const first = list[0] as FootingSolved;
  const { range, floor, values } = first;
  return (
    <Section
      title="Výšky"
      info="Základová spára je úroveň, na které patka stojí; bez ruční změny ji dá výška typu."
    >
      <TopFields
        value={values.top}
        mixed={mixedTop(list)}
        floor={floor}
        current={range.top}
        testid="footing"
        host="Pata sloupku"
        beside
        onSet={(top) => update({ top })}
      />
      <MmField
        label="Základová spára (mm)"
        testid="footing-bottom"
        value={sameValue(list.map((f) => f.range.bottom))}
        onSet={(v) => v !== null && update({ bottom: v - floor })}
      />
      <Info
        label="Pod upraveným terénem"
        testid="footing-depth"
        value={`${mm(groundLevel(s.model, first.footing.storeyId) - range.bottom)} mm`}
      />
    </Section>
  );
}

export function PadResult({ s, list }: Omit<P, 'update'>) {
  const one = list.length === 1 ? list[0] : undefined;
  const q = one ? footingQuantities(one) : totalQuantities(list);
  const typeId = sameValue(list.map((f) => f.type.id));
  const same = Object.values(s.model.footings).filter((f) => f.typeId === typeId).length;
  return (
    <Section title="Výsledek" info="Kde se patka potká s pasem nebo deskou, beton se počítá jednou.">
      <Info label="Beton" testid="footing-concrete" value={`${dec(round2(q.concrete))} m³`} />
      {typeId && (
        <>
          <Info label="Stejných v projektu" testid="footing-same" value={`${same} ks`} />
          <button data-testid="open-footing-type-editor" onClick={() => openTypeEditor(s, typeId)}>
            Upravit v editoru typů…
          </button>
        </>
      )}
    </Section>
  );
}
