// Info box vybraného terénu (schválená maketa D1, D2, PU1): Podklad, Vrstevnice, Ve 3D, Poloha a Vzhled. Skupiny
// dalších etap (úpravy, objemy) se ukážou, až budou fungovat.
import {
  isPlaced,
  isSurvey,
  terrainOptions,
  terrainPhoto,
  type GridSource,
  type TerrainSource,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { active3d } from '../../view3d/state.ts';
import { Icon } from '../icons/Icon.tsx';
import { Group, Groups, InfoHead, Row } from '../infopanel/parts.tsx';
import { Button } from '../kit/Button.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { Popover } from '../kit/Popover.tsx';
import { AddSource, SurveyGroups, SurveySource } from './SurveyInfo.tsx';
import { canReload, isGrid, reloadAll, sideOf } from './open.ts';
import { ContoursGroup } from './TerrainDrawing.tsx';
import { Check, cz, Meters, Value } from './parts.tsx';
import '../../styles/terrain.css';
import { slovo } from '../../session/sada-okna.ts';

const yearOf = (g: TerrainSource) => g.fetched.slice(0, 4);
const originOf = (g: GridSource) => (g.origin === 'cuzk' ? 'ČÚZK, orientační' : 'vlastní výšky');

function Source({ g, only, remove }: { g: GridSource; only: boolean; remove: () => void }) {
  const cuzk = g.origin === 'cuzk';
  return (
    <div class="tw-source" data-testid="terrain-source">
      <Icon name={cuzk ? 'import' : 'terrain'} size={18} />
      <span>
        <b>{cuzk ? 'Okolí z ČÚZK, orientační' : 'Vlastní výšky'}</b>
        <small>
          {cuzk ? 'DMR 5G · ' : ''}
          {sideOf(g)} × {Math.round((g.rows - 1) * g.step)} m · {yearOf(g)}
        </small>
      </span>
      <Popover button="⋯" class="icon-btn" title="Další" testid="terrain-source-more" right>
        {(close) => (
          <MenuItem
            icon="trash"
            label={only ? 'Odebrat terén' : 'Odebrat podklad'}
            testid="terrain-remove"
            onClick={() => (close(), remove())}
          />
        )}
      </Popover>
    </div>
  );
}

const AROUND = [10, 25, 50, 100] as const;

function In3D({ s }: { s: Session }) {
  const v = active3d(s);
  const o = terrainOptions(v);
  const site = s.model.site;
  const set = (p: Partial<typeof o>) => s.run('view3d.setTerrain', { viewId: v.id, ...p });
  const custom = o.around !== null && !(AROUND as readonly number[]).includes(o.around);
  return (
    <Group s={s} k="ter-3d" icon="eye" title="Ve 3D" sum="co ukázat">
      {site && terrainPhoto(site) && (
        <Check on={o.photo} testid="terrain-photo" set={(photo) => set({ photo })}>
          Ortofoto (letecký snímek)
        </Check>
      )}
      <Check on={o.contours} testid="terrain-contours" set={(contours) => set({ contours })}>
        Vrstevnice na terénu
      </Check>
      {!!site?.parcels.length && (
        <Check on={o.parcels} testid="terrain-parcels" set={(parcels) => set({ parcels })}>
          Hranice parcel
        </Check>
      )}
      <Row label="Okolí">
        <select
          data-testid="terrain-around"
          value={String(o.around ?? 'all')}
          onChange={(e) => {
            const t = e.currentTarget.value;
            set({ around: t === 'all' ? null : Number(t) });
          }}
        >
          {[...AROUND, ...(custom ? [o.around as number] : [])].map((m) => (
            <option key={m} value={String(m)}>
              {m} m
            </option>
          ))}
          <option value="all">celý terén</option>
        </select>
      </Row>
    </Group>
  );
}

function Place({ s }: { s: Session }) {
  const g = s.model.project.georef;
  return (
    <Group
      s={s}
      k="ter-poloha"
      icon="map-pin"
      title="Poloha"
      sum={`±0,000 = ${cz(g.elevationBpv, 3)} m n. m.`}
    >
      <Row label="±0,000 =">
        <Meters
          value={g.elevationBpv}
          testid="terrain-info-zero"
          label="Nadmořská výška ±0,000"
          set={(elevationBpv) => s.run('project.setGeoreference', { ...g, elevationBpv })}
        />
      </Row>
      {isPlaced(g) && (
        <>
          <Value label="Počátek Y">{cz(g.sjtskY, 2)} m</Value>
          <Value label="Počátek X">{cz(g.sjtskX, 2)} m</Value>
          <Value label="Natočení k severu">{cz(g.rotationDeg, 0)}°</Value>
        </>
      )}
      <p class="tw-hint">Změna ±0,000 posune terén. Dům stojí.</p>
    </Group>
  );
}

export function TerrainInfo({ s }: { s: Session }) {
  const sources = s.model.site?.terrain?.sources ?? [];
  const first = sources[0];
  if (!first) return null;
  const surveys = sources.filter(isSurvey);
  const grids = sources.filter(isGrid);
  const cuzk = grids.some((g) => g.origin === 'cuzk');
  const from = surveys.length
    ? `zaměření${grids.length ? ' + ' : ''}${grids.length ? (cuzk ? 'ČÚZK' : 'vlastní výšky') : ''}`
    : `${originOf(first as GridSource)}, ${yearOf(first)}`;
  const reload = grids.filter(canReload);
  const remove = (id: string) =>
    sources.length === 1 ? s.run('terrain.delete', {}) : s.run('terrain.removeSource', { sourceId: id });
  return (
    <>
      <InfoHead icon="terrain" title="Terén" sub={`vybraný · ${from}`} />
      <Groups>
        <Group s={s} k="ter-podklad" icon="layers" title="Podklad" sum={from}>
          {surveys.map((src) => (
            <SurveySource key={src.id} s={s} src={src} remove={() => remove(src.id)} />
          ))}
          {grids.map((g) => (
            <Source key={g.id} g={g} only={sources.length === 1} remove={() => remove(g.id)} />
          ))}
          <div class="ter-btns">
            <AddSource s={s} around={grids.length > 0} />
            {reload.length > 0 && (
              <Button testid="terrain-reload" onClick={() => void reloadAll(s)}>
                Načíst znovu
              </Button>
            )}
          </div>
        </Group>
        <SurveyGroups s={s} list={surveys} />
        <ContoursGroup s={s} />
        <In3D s={s} />
        <Place s={s} />
        <Group s={s} k="ter-vzhled" icon="brush" title="Vzhled" sum="podle vrstvy Terén">
          <p class="tw-hint">
            Viditelnost a barvu řídí vrstva Terén {slovo('ve stylu pohledu', 'v sadě pohledu')}.
          </p>
        </Group>
      </Groups>
    </>
  );
}
