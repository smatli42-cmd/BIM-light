// Info box situace: vybraný podklad (maketa SA2) – síla, vzhled čar na snímku, krok vrstevnic a odebrání z projektu.
import {
  ADDRESSES,
  backdropName,
  CADASTRE,
  CONTOURS,
  contourStep,
  imageOfBackdrop,
  pixelOf,
  siteGraphics,
  STREETS,
  type Backdrop,
  type Model,
  type View,
} from '@bim-light/core';
import { setLocalItems } from '../../session/local-items.ts';
import type { Session } from '../../session/session.ts';
import { Group, Row } from '../infopanel/parts.tsx';
import { Button } from '../kit/Button.tsx';
import { cz } from '../terrain/parts.tsx';
import { setBackdrop, sourceOf } from './BackdropList.tsx';
import { dayText } from './check.ts';
import { Seg } from './site-picked.tsx';

const STRENGTHS = [30, 60, 100] as const;
const STEPS = [0.25, 0.5, 1, 2, 5] as const;

/** Den stažení kresleného podkladu. */
function drawnDay(m: Model, id: string): string | undefined {
  if (id === CADASTRE) return m.site?.cadastre?.fetched;
  if (id === STREETS || id === ADDRESSES) return m.site?.names?.fetched;
  if (id === CONTOURS) return m.site?.terrain?.sources[0]?.fetched;
  return m.site?.parcels.find((p) => p.fetched)?.fetched;
}

/** Čím se podklad odebere z projektu a jak se tlačítko jmenuje; vrstevnice patří terénu. */
function removal(id: string, image: boolean): readonly [string, string] | null {
  if (image) return [id, 'Odebrat z projektu'];
  if (id === CONTOURS) return null;
  if (id === CADASTRE) return ['cadastre', 'Odebrat katastrální mapu z projektu'];
  if (id === STREETS || id === ADDRESSES) return ['names', 'Odebrat ulice a adresy z projektu'];
  return ['parcels', 'Odebrat parcely z projektu'];
}

function ContourStep({ s, v }: { s: Session; v: View }) {
  return (
    <Row label="Vrstevnice po">
      <select
        data-testid="contour-step"
        value={String(contourStep({ gx: siteGraphics(s.model, v) }))}
        onChange={(e) => setLocalItems(s, { 'site.contour': { options: { step: e.currentTarget.value } } })}
      >
        {STEPS.map((m) => (
          <option key={m} value={String(m)}>
            {String(m).replace('.', ',')} m
          </option>
        ))}
      </select>
    </Row>
  );
}

function Casing({ s, v }: { s: Session; v: View }) {
  const casing = siteGraphics(s.model, v).item('site.casing') !== null;
  return (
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
  );
}

export function BackdropPart({ s, v, b }: { s: Session; v: View; b: Backdrop }) {
  const i = imageOfBackdrop(s.model, b.id);
  const pixel = i ? `, ${cz(pixelOf(i) * 100, pixelOf(i) < 0.2 ? 1 : 0)} cm na bod` : '';
  const from = i ? (i.origin === 'cuzk' ? 'ČÚZK' : 'vlastní obrázek') : sourceOf(s.model, v, b.id);
  const day = i?.fetched ?? drawnDay(s.model, b.id);
  const gone = removal(b.id, !!i);
  // Síla z předvolby výkresu nemusí být jedna z nabízených.
  const strengths = [...new Set<number>([...STRENGTHS, b.strength])].sort((x, y) => x - y);
  return (
    <Group
      s={s}
      k="sit-podklad"
      icon="brush"
      title={backdropName(s.model, b.id)}
      sum={`${from}${pixel}${day ? `, ${i ? day.slice(0, 4) : dayText(day)}` : ''}`}
    >
      <Seg
        label="Síla"
        testid="backdrop-strength"
        value={b.strength}
        list={strengths.map((x) => [x, `${x} %`] as const)}
        set={(strength) => setBackdrop(s, v, b.id, { strength })}
      />
      {b.id === CONTOURS && <ContourStep s={s} v={v} />}
      {i && !(i.kind === 'network' || i.kind === 'survey') && <Casing s={s} v={v} />}
      {gone && (
        <Button
          small
          testid="backdrop-remove"
          title="Smaže podklad ze všech pohledů; Ctrl+Z ho vrátí"
          onClick={() => s.run('site.removeBackdrop', { backdropId: gone[0] })}
        >
          {gone[1]}
        </Button>
      )}
    </Group>
  );
}
