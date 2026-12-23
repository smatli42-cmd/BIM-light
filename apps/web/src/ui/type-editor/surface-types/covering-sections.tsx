// Sekce úpravy povrchu (docs/maketa-editor-typu-ostatni.md 2.8): Druh a materiál, Povrch, Zarovnání spárořezu,
// Vlastnosti a výpis. Barvu a formát má povrch (Rozhodl Code 24): tady se vybírá, mění se v záložce Povrchy.
import {
  coveringAppearance,
  COVERING_DEFAULT_LOOKS,
  COVERING_KIND_LABELS,
  COVERING_KINDS,
  coveringTypeAreas,
  coveringTypeUsage,
  TILE_ALIGNS,
  type CoveringKind,
  type CoveringType,
} from '@bim-light/core';
import { Btn, Row, Seg, Stack, Value } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { alignTile, KIND_TILES } from '../../surface-picture/index.ts';
import { MaterialRow, MaterialsLink, Note } from '../layer-types/controls.tsx';
import { TextField, Tiles } from '../shell/inputs.tsx';
import type { KindCtx } from '../shell/kind.ts';
import type { TypeSection } from '../shell/types.ts';
import { KIND_NAMES, lookSum, tileText } from './covering-list.ts';
import { ALIGN_NAMES } from './look-text.ts';
import { Acts, counted, LookCard, openType } from './parts.tsx';

interface P {
  readonly c: KindCtx;
  readonly t: CoveringType;
}

const update = ({ c, t }: P, patch: object) => c.s.run('coveringType.update', { typeId: t.id, ...patch }).ok;

/** Obklad, dlažba a sokl potřebují povrch s dílci: chybí-li, dostanou se změnou druhu výchozí povrch druhu. */
function setKind(p: P, kind: CoveringKind) {
  const params = { typeId: p.t.id, kind };
  const look = COVERING_DEFAULT_LOOKS[kind];
  const fits = p.c.s.editor.preview('coveringType.update', params) !== null;
  update(p, { kind, ...(!fits && look ? { appearanceId: look } : {}) });
}

function Kind(p: P) {
  const { c, t } = p;
  return (
    <>
      <Tiles
        label="Druh"
        testid="covering-kind"
        k="face"
        v="re"
        cols={4}
        items={COVERING_KINDS.map(
          (k) => [k, k === 'flooring' ? 'podlaha' : KIND_NAMES[k], KIND_TILES[k]] as const,
        )}
        value={t.kind}
        onPick={(k) => setKind(p, k as CoveringKind)}
      />
      <MaterialRow
        s={c.s}
        testid="covering-material"
        value={t.materialId ?? ''}
        none="bez materiálu"
        label="materiál úpravy"
        k="face"
        v="re"
        onPick={(id) => void update(p, { materialId: id || null })}
      />
      <Note>
        Nabízí se jen tam, kde dává smysl: obklad na stěnu, dlažba na podlahu, podhled na strop.{' '}
        <MaterialsLink s={c.s} {...(t.materialId ? { id: t.materialId } : {})} />
      </Note>
    </>
  );
}

function Look(p: P) {
  const { c, t } = p;
  const { s, m } = c;
  const a = coveringAppearance(m, t);
  const { look, size, joint, bond } = tileText(m, t);
  const pick = (appearanceId: string | null) => void update(p, { appearanceId });
  const own = () => a && void s.run('appearance.own', { appearanceId: a.id, coveringTypeId: t.id });
  return (
    <>
      <Stack label="Povrch" k="col" v="pl">
        <Seg
          label="Povrch"
          testid="covering-look-from"
          options={[
            ['material', 'podle materiálu'],
            ['library', 'z knihovny'],
          ]}
          value={t.appearanceId ? 'library' : 'material'}
          onPick={(v) => {
            if (v === 'material') return t.appearanceId ? pick(null) : undefined;
            if (!t.appearanceId) pick(a?.id ?? COVERING_DEFAULT_LOOKS[t.kind] ?? 'povrch.malba-bila');
          }}
        />
      </Stack>
      <LookCard s={s} value={a?.id ?? null} empty="Bez povrchu" none="podle materiálu" onPick={pick} />
      {size && (
        <Value
          label={look.tile ? (look.grid ? 'Rastr' : 'Dílec') : 'Čáry'}
          k="tw th"
          v="pl"
          testid="covering-tile"
        >
          {size} mm
        </Value>
      )}
      {look.tile && (
        <>
          <Value label={look.grid ? 'Profil' : 'Spára'} k="gap" v="pl">
            {joint.replace(/^\S+ /, '')} mm
          </Value>
          <Value label="Vazba" k="bond" v="pl">
            {bond}
          </Value>
        </>
      )}
      {a && (
        <Acts>
          <Btn testid="covering-look-edit" onClick={() => openType(s, a.id)}>
            Upravit povrch
          </Btn>
          <Btn testid="covering-look-own" onClick={own}>
            <Icon name="copy" size={15} />
            Vlastní kopie
          </Btn>
        </Acts>
      )}
      <Note>
        Rozměry patří povrchu. <b>Upravit povrch</b> je změní všude, <b>Vlastní kopie</b> jen tady.
      </Note>
    </>
  );
}

const Align = (p: P) => (
  <>
    <Tiles
      label="Klást"
      testid="covering-align"
      k="al"
      v="po"
      cols={3}
      items={TILE_ALIGNS.map((k) => [k, ALIGN_NAMES[k], alignTile(k)] as const)}
      value={p.t.align ?? 'corner'}
      onPick={(align) => void update(p, { align })}
    />
    <Note>Platí pro nové plochy. Na jedné stěně ho změníš v pohledu na místnost.</Note>
  </>
);

/** „41,2 m²“. */
const m2 = (mm2: number) => `${(Math.round(mm2 / 1e5) / 10).toString().replace('.', ',')} m²`;

function Props(p: P) {
  const { t, c } = p;
  const rooms = coveringTypeUsage(c.m, t.id);
  return (
    <>
      <Row label="Výrobce">
        <TextField
          testid="covering-manufacturer"
          value={t.manufacturer ?? ''}
          placeholder="např. výrobce obkladů"
          onSet={(manufacturer) => void update(p, { manufacturer })}
        />
      </Row>
      <Row label="Výrobek">
        <TextField
          testid="covering-product"
          value={t.product ?? ''}
          placeholder="název řady"
          onSet={(product) => void update(p, { product })}
        />
      </Row>
      <Value label="Používá" testid="covering-used">
        {rooms
          ? `${counted(rooms, ['místnost', 'místnosti', 'místností'])} · ${m2(coveringTypeAreas(c.m).get(t.id) ?? 0)}`
          : 'zatím žádná místnost'}
      </Value>
      {t.source && <Note>Vznikl ze vzoru z knihovny úprav.</Note>}
    </>
  );
}

export function coveringSections(c: KindCtx): TypeSection[] {
  const t = c.m.coveringTypes[c.id];
  if (!t) return [];
  const p = { c, t };
  const material = c.m.materials[t.materialId ?? '']?.name;
  const { look } = tileText(c.m, t);
  const align: TypeSection[] = look.tile
    ? [
        {
          id: 'align',
          icon: 'tile-origin',
          title: 'Zarovnání spárořezu',
          sum: ALIGN_NAMES[t.align ?? 'corner'],
          view: 'po',
          keys: 'al',
          body: () => <Align {...p} />,
        },
      ]
    : [];
  return [
    {
      id: 'kind',
      icon: 'tiles-large',
      title: 'Druh a materiál',
      sum: `${COVERING_KIND_LABELS[t.kind]} · ${material ?? 'bez materiálu'}`,
      view: 're',
      keys: 'face',
      body: () => <Kind {...p} />,
    },
    {
      id: 'look',
      icon: 'hatch',
      title: 'Povrch',
      sum: lookSum(c.m, t, coveringAppearance(c.m, t)?.name),
      view: 'pl',
      keys: 'col ncs tw th gap jcol bond rot',
      body: () => <Look {...p} />,
    },
    ...align,
    {
      id: 'props',
      icon: 'contents',
      title: 'Vlastnosti a výpis',
      sum: `${t.manufacturer || 'výrobce nezadán'} · IfcCovering`,
      view: 're',
      keys: '',
      body: () => <Props {...p} />,
    },
  ];
}
