// Sekce typu zábradlí (docs/maketa-editor-typu-ostatni.md 2.5): Madlo, Sloupky a kotvení, Výplň, Konce madla,
// Vlastnosti a výpis. Výška zábradlí patří nakreslenému kusu, ne typu.
import { POST_PROFILE_KEYS, type PostProfile, type RailingType } from '@bim-light/core';
import { Pick, Row, Value } from '../../field-picture/parts.tsx';
import {
  END_TILES,
  INFILL_TILES,
  MOUNT_TILES,
  profileTile,
  TREAD_TILES,
} from '../../railing-picture/index.ts';
import { IconNote, MaterialRow, MaterialsLink, Note } from '../layer-types/controls.tsx';
import { TextField, Tiles } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { Num, NumBox } from '../shell/num.tsx';
import type { MemberCtx } from './ctx.ts';
import { INFILL_NAMES, POST_SHORT, RAIL_ORDER, RAIL_TILES, railingSums } from './railing-fields.ts';

interface P {
  readonly c: MemberCtx;
  readonly t: RailingType;
}

const setProfile = ({ c }: P, part: 'rail' | 'post', profile: string) =>
  void c.s.run('railingType.setProfile', { typeId: c.id, part, profile });

/** Materiál dílu: madlo, sloupky nebo výplň. */
const PartMaterial = (p: P & { part: 'topRail' | 'posts' | 'infill'; id: string; k: string; v: string }) => (
  <MaterialRow
    s={p.c.s}
    testid={`railing-type-${p.id}`}
    value={p.t[p.part].materialId ?? ''}
    label={{ topRail: 'materiál madla', posts: 'materiál sloupků', infill: 'materiál výplně' }[p.part]}
    k={p.k}
    v={p.v}
    onPick={(materialId) => void p.c.update({ [p.part]: { materialId } })}
  />
);

const RAIL_ITEMS = RAIL_ORDER.map((k) => [k, RAIL_TILES[k], profileTile(k)] as const);

function Rail(p: P) {
  return (
    <>
      <Tiles
        label="Profil"
        testid="railing-type-profile"
        k="rail"
        v="re"
        cols={3}
        items={RAIL_ITEMS}
        value={p.t.topRail.profile}
        onPick={(v) => setProfile(p, 'rail', v)}
      />
      <Num c={p.c} id="railing-type-rail-w" />
      <Num c={p.c} id="railing-type-rail-d" />
      <PartMaterial {...p} part="topRail" id="rail-material" k="rail" v="re" />
      <Note>Výška zábradlí patří kusu: na podestě 1 000, na rameni 900 mm.</Note>
    </>
  );
}

function Post(p: P) {
  const { c, t } = p;
  return (
    <>
      <Tiles
        label="Kotvení"
        testid="railing-type-mount"
        k="anc"
        v="re"
        cols={4}
        items={[
          ['top', 'shora', MOUNT_TILES.top],
          ['side', 'z boku', MOUNT_TILES.side],
        ]}
        value={t.posts.mount}
        onPick={(mount) => c.update({ posts: { mount } })}
      />
      <Num c={c} id="railing-type-anchor" />
      <Row label="Profil" k="post" v="re" box>
        <Pick
          testid="railing-type-post-profile"
          value={t.posts.profile}
          options={POST_PROFILE_KEYS.map((k: PostProfile) => [k, POST_SHORT[k]] as const)}
          onPick={(v) => setProfile(p, 'post', v)}
        />
      </Row>
      <Row label="Průřez podél × napříč" k="post" v="re">
        <span class="mt-pair">
          <NumBox c={c} id="railing-type-post" />
          <NumBox c={c} id="railing-type-post-d" />
        </span>
      </Row>
      {t.posts.width <= 0 && <Note>Průřez podél 0 = zábradlí bez sloupků.</Note>}
      <Num c={c} id="railing-type-spacing" />
      <Tiles
        label="Na stupni"
        testid="railing-type-on-tread"
        k="step"
        v="sch"
        cols={4}
        items={[
          ['front', 'u hrany', TREAD_TILES.front],
          ['middle', 'uprostřed', TREAD_TILES.middle],
          ['back', 'vzadu', TREAD_TILES.back],
        ]}
        value={t.posts.onTread}
        onPick={(onTread) => c.update({ posts: { onTread } })}
      />
      <PartMaterial {...p} part="posts" id="post-material" k="post" v="re" />
    </>
  );
}

const INFILL_ITEMS = INFILL_NAMES.map(([k, name]) => [k, name, INFILL_TILES[k]] as const);

function Infill(p: P) {
  const { c, t } = p;
  const filled = t.infill.kind !== 'none';
  return (
    <>
      <div class="lt-kind">
        <Tiles
          label="Výplň"
          testid="railing-type-infill"
          k="fill"
          v="po"
          cols={5}
          items={INFILL_ITEMS}
          value={t.infill.kind}
          onPick={(kind) => c.update({ infill: { kind } })}
        />
      </div>
      <Num c={c} id="railing-type-gap" />
      <Num c={c} id="railing-type-size" />
      <Num c={c} id="railing-type-bottom" />
      {filled && <PartMaterial {...p} part="infill" id="infill-material" k="fill" v="po" />}
      <Note testid="railing-type-gap-note">
        V bytech a kde jsou děti se hlídá mezera nejvýš 80 mm, jinde 120 mm.
      </Note>
    </>
  );
}

function Ends({ c, t }: P) {
  return (
    <>
      <Tiles
        label="Zakončení"
        testid="railing-type-end"
        k="endk"
        v="po"
        cols={4}
        items={[
          ['straight', 'rovně', END_TILES.straight],
          ['down', 'ohyb dolů', END_TILES.down],
        ]}
        value={t.end}
        onPick={(end) => c.update({ end })}
      />
      <Num c={c} id="railing-type-ext-start" />
      <Num c={c} id="railing-type-ext-end" />
      <Note>Přesah platí na koncích, které leží na rameni schodů; u kusu jde zadat zvlášť.</Note>
    </>
  );
}

const Props = ({ c, t }: P) => (
  <>
    <Row label="Popis do výpisu">
      <TextField
        key={t.id}
        testid="railing-type-description"
        value={t.description ?? t.name}
        onSet={(description) => void c.update({ description })}
      />
    </Row>
    <Value label="Třída IFC" testid="railing-type-ifc">
      IfcRailingType
    </Value>
    <IconNote icon="hatch">
      Barvy a šrafy se berou z materiálu. <MaterialsLink s={c.s} id={t.topRail.materialId ?? ''} />
    </IconNote>
  </>
);

export function railingSections(c: MemberCtx): TypeSection[] {
  const t = c.m.railingTypes[c.id];
  if (!t) return [];
  const sum = railingSums(c.m, t);
  const p = { c, t };
  return [
    {
      ...{ id: 'rail', icon: 'handrail', title: 'Madlo', sum: sum.rail, view: 're' },
      ...{ keys: 'rail raild', body: () => <Rail {...p} /> },
    },
    {
      ...{ id: 'post', icon: 'rail-post', title: 'Sloupky a kotvení', sum: sum.post, view: 'po' },
      ...{ keys: 'anc post pitch step', body: () => <Post {...p} /> },
    },
    {
      ...{ id: 'fill', icon: 'railing', title: 'Výplň', sum: sum.fill, view: 'po' },
      ...{ keys: 'fill gap bot', body: () => <Infill {...p} /> },
    },
    {
      ...{ id: 'ends', icon: 'extend', title: 'Konce madla', sum: sum.ends, view: 'po' },
      ...{ keys: 'endk ovs ove', body: () => <Ends {...p} /> },
    },
    {
      ...{ id: 'props', icon: 'contents', title: 'Vlastnosti a výpis', sum: sum.props, view: 'd3' },
      ...{ keys: '', body: () => <Props {...p} /> },
    },
  ];
}
