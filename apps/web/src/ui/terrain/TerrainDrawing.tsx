// Terén ve výkresech v info boxu (schválená maketa PU1, RE1, RE2): Vrstevnice u vybraného terénu, Terén v řezu /
// v pohledu a Okótovat u výkresu bez výběru. Vzhled mění styl pohledu, kóty vkládá příkaz levelDim.terrain.
import type { Section } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import {
  contourStep,
  setTerrainItem,
  setTerrainItems,
  terrainPart,
  type LookView,
} from '../../session/terrain-look.ts';
import { Group, Row } from '../infopanel/parts.tsx';
import { Button } from '../kit/Button.tsx';
import { Input } from '../kit/Input.tsx';
import { Seg } from '../site/site-picked.tsx';
import { Check, cz } from './parts.tsx';
import { slovo } from '../../session/sada-okna.ts';

const STEPS = [0.25, 0.5, 1] as const;
const EVERY = [
  ['0', 'žádná'],
  ['2', 'každá druhá'],
  ['4', 'každá čtvrtá'],
  ['5', 'každá pátá'],
  ['10', 'každá desátá'],
] as const;

export function ContoursGroup({ s }: { s: Session }) {
  const v = s.view;
  const step = contourStep(s, v);
  const thin = terrainPart(s, v, 'terrain.contour');
  const major = terrainPart(s, v, 'terrain.contourMajor');
  const every = String(major.options.every ?? '5');
  const word = EVERY.find(([k]) => k === every)?.[1] ?? '';
  const sum = !thin.visible && !major.visible ? 'nekreslí se' : `po ${cz(step, step === 0.25 ? 2 : step % 1 ? 1 : 0)} m, ${every === '0' ? 'bez silných' : `${word} silně`}`; // prettier-ignore
  const show = (visible: boolean) => {
    setTerrainItems(s, v, { 'terrain.contour': { visible }, 'terrain.contourMajor': { visible } });
  };
  return (
    <Group s={s} k="ter-vrstevnice" icon="contours" title="Vrstevnice" sum={sum}>
      <Check on={thin.visible || major.visible} testid="terrain-plan-contours" set={show}>
        Kreslit v půdorysu
      </Check>
      <Seg<number>
        label="Po"
        testid="terrain-step"
        value={step}
        list={STEPS.map((x) => [x, x === 1 ? '1 m' : cz(x, x === 0.25 ? 2 : 1)] as const)}
        set={(x) => setTerrainItem(s, v, 'terrain.contour', { options: { step: String(x) } })}
      />
      <Row label="Silná">
        <select
          data-testid="terrain-every"
          value={every}
          onChange={(e) =>
            setTerrainItem(s, v, 'terrain.contourMajor', { options: { every: e.currentTarget.value } })
          }
        >
          {EVERY.map(([k, name]) => (
            <option key={k} value={k}>
              {name}
            </option>
          ))}
        </select>
      </Row>
      <Check
        on={major.options.labels !== false}
        testid="terrain-labels"
        set={(labels) => setTerrainItem(s, v, 'terrain.contourMajor', { options: { labels } })}
      >
        Popsat výšku silných
      </Check>
      <p class="tw-hint">
        Kreslí se v půdorysu u země. Změna platí pro všechny půdorysy{' '}
        {slovo('ve stylu pohledu', 'v sadě pohledu')}.
      </p>
    </Group>
  );
}

function InSection({ s, v }: { s: Session; v: LookView }) {
  const part = (key: 'terrain.line' | 'terrain.throughHouse' | 'terrain.soil') => ({
    on: terrainPart(s, v, key).visible,
    set: (visible: boolean) => void setTerrainItem(s, v, key, { visible }),
  });
  const depth = Number(terrainPart(s, v, 'terrain.soil').options.depth ?? 5);
  return (
    <Group s={s} k="ter-rez" icon="terrain" title="Terén v řezu" sum="rostlý terén">
      <Check {...part('terrain.line')} testid="terrain-line">
        Rostlý terén (plně, silně)
      </Check>
      <Check {...part('terrain.throughHouse')} testid="terrain-through">
        Rostlý terén přes dům (čárkovaně)
      </Check>
      <Check {...part('terrain.soil')} testid="terrain-soil">
        Šrafa zeminy pod čárou
      </Check>
      <Row label="Pruh šrafy">
        <span class="ib5-unit" data-unit="mm">
          <Input
            type="number"
            min={1}
            max={50}
            step={1}
            data-testid="terrain-soil-depth"
            value={depth}
            onChange={(e) => {
              const d = Number(e.currentTarget.value);
              if (d >= 1 && d <= 50) setTerrainItem(s, v, 'terrain.soil', { options: { depth: d } });
            }}
          />
        </span>
      </Row>
      <p class="tw-hint">
        Čáry, šrafu a slova RT / UT má{' '}
        {slovo(
          'styl pohledu. Změna platí pro všechny řezy v něm.',
          'sada pohledu. Změna platí pro všechny řezy v ní.',
        )}
      </p>
    </Group>
  );
}

function InElevation({ s, v }: { s: Session; v: LookView }) {
  const pick = (key: 'terrain.line' | 'terrain.below', label: string, name: string, testid: string) => (
    <Row label={label}>
      <select
        data-testid={testid}
        value={terrainPart(s, v, key).visible ? 'on' : 'off'}
        onChange={(e) => setTerrainItem(s, v, key, { visible: e.currentTarget.value === 'on' })}
      >
        <option value="on">{name}</option>
        <option value="off">nekreslit</option>
      </select>
    </Row>
  );
  return (
    <Group s={s} k="ter-rez" icon="terrain" title="Terén v pohledu" sum="čára u paty fasády">
      {pick('terrain.line', 'Čára terénu', 'u paty domu', 'terrain-line')}
      {pick('terrain.below', 'Pod terénem', 'čárkovaně', 'terrain-below')}
      <p class="tw-hint">
        Čára jde přesně tam, kde se terén dotýká fasády. Kopec mezi tebou a domem fasádu nezakryje.
      </p>
    </Group>
  );
}

/** Skupiny výkresu řezu nebo pohledu; bez terénu se info box nemění. */
export function TerrainDrawingGroups({ s, sec }: { s: Session; sec: Section }) {
  if (!s.model.site?.terrain || (sec.purpose && sec.purpose !== 'building')) return null;
  return (
    <>
      {sec.kind === 'section' ? <InSection s={s} v={sec} /> : <InElevation s={s} v={sec} />}
      <Group s={s} k="ter-koty" icon="level-dim" title="Okótovat" sum="terén, podlaží">
        <div class="ter-btns">
          <Button
            testid="terrain-dims"
            title="Kóty terénu po obou stranách domu; kóty RT / UT u nároží z půdorysu mají přednost"
            onClick={() => s.run('levelDim.terrain', { sectionId: sec.id })}
          >
            Terén u domu
          </Button>
          <Button
            testid="terrain-dim-any"
            title="Nástroj Výšková kóta: klik na čáru terénu, hranu nebo úroveň podlaží"
            onClick={() => s.setTool('levelDim')}
          >
            Kamkoli…
          </Button>
        </div>
      </Group>
    </>
  );
}
