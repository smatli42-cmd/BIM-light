// Sekce typu vikýře (docs/maketa-editor-typu-ostatni.md 2.7): Tvar, Stěny, Střecha vikýře, Vlastnosti a výpis.
import { hostRoofType, type DormerType } from '@bim-light/core';
import { Row, Seg } from '../../field-picture/parts.tsx';
import { SHAPE_TILES } from '../../dormer-picture/index.ts';
import { Note } from '../layer-types/controls.tsx';
import type { MemberCtx } from '../member-types/ctx.ts';
import { TextField, Tiles, type Tile } from '../shell/inputs.tsx';
import { visitType } from '../shell/type-return.ts';
import type { TypeSection } from '../shell/types.ts';
import { dormerSums, ownRoofType, roofPiece, roofPieces, wallPiece, wallPieces } from './pieces.ts';
import { TypeCard } from './TypeCard.tsx';

interface P {
  readonly c: MemberCtx;
  readonly t: DormerType;
}

const SHAPES: readonly Tile[] = [
  ['shed', 'pultový', SHAPE_TILES.shed],
  ['gable', 'sedlový', SHAPE_TILES.gable, true],
  ['hip', 'valbový', SHAPE_TILES.hip, true],
];

const Shape = ({ c, t }: P) => (
  <>
    <Tiles
      label="Tvar"
      testid="dormer-shape"
      k="roof front side"
      v="d3"
      cols={3}
      items={SHAPES}
      value={t.kind}
      onPick={(kind) => void c.update({ kind })}
    />
    <Note>
      Sedlový a valbový vikýř zatím program neumí. Šířku, výšku čela, polohu a sklon má každý vikýř svoje –
      nastavíš je v info panelu.
    </Note>
  </>
);

function Wall(p: P & { label: string; testid: string; field: 'frontWallTypeId' | 'cheekWallTypeId' }) {
  const { c, t, field } = p;
  const front = field === 'frontWallTypeId';
  return (
    <TypeCard
      label={p.label}
      testid={p.testid}
      k={front ? 'front' : 'side'}
      v={front ? 're' : 'd3'}
      value={wallPiece(c.m, t[field])}
      list={() => wallPieces(c.m)}
      onOpen={(id) => visitType(c.s, t.id, id)}
      onPick={(id) => void c.update({ [field]: id })}
    />
  );
}

const Walls = (p: P) => (
  <>
    <Wall {...p} label="Čelo" testid="dormer-front" field="frontWallTypeId" />
    <Wall {...p} label="Bočnice" testid="dormer-cheek" field="cheekWallTypeId" />
    <Note>Skladbu změníš v typu stěny – otevře se kliknutím na obrázek.</Note>
  </>
);

function Roof({ c, t }: P) {
  const own = t.roofTypeId !== null;
  const id = t.roofTypeId ?? hostRoofType(c.m, t.id);
  return (
    <>
      <Row label="Skladba" k="roof" v="re" box>
        <Seg
          label="Skladba střechy vikýře"
          testid="dormer-roof-own"
          options={[
            ['main', 'jako hlavní'],
            ['own', 'vlastní typ'],
          ]}
          value={own ? 'own' : 'main'}
          onPick={(v) =>
            v !== (own ? 'own' : 'main') &&
            void c.update({ roofTypeId: v === 'own' ? ownRoofType(c.m, t) : null })
          }
        />
      </Row>
      {id && (
        <TypeCard
          label={own ? 'Střecha vikýře' : 'Hlavní střecha'}
          testid="dormer-roof"
          k="roof"
          v="re"
          fixed={!own}
          value={roofPiece(c.m, id)}
          list={() => roofPieces(c.m)}
          onOpen={(to) => visitType(c.s, t.id, to)}
          onPick={(roofTypeId) => void c.update({ roofTypeId })}
        />
      )}
      <Note>Pod 12° sklonu se hodí plechová krytina, ne tašky.</Note>
    </>
  );
}

const Props = ({ c, t }: P) => (
  <>
    <Row label="Popis do výpisu">
      <TextField
        key={t.id}
        testid="dormer-type-description"
        value={t.description ?? t.name}
        onSet={(description) => void c.update({ description })}
      />
    </Row>
    <Note>Okno v čele je samostatné okno – vybereš ho kliknutím ve výkresu.</Note>
  </>
);

export function dormerSections(c: MemberCtx): TypeSection[] {
  const t = c.m.dormerTypes[c.id];
  if (!t) return [];
  const sum = dormerSums(c.m, t);
  const p = { c, t };
  return [
    {
      ...{ id: 'shape', icon: 'roof', title: 'Tvar', sum: sum.shape, view: 'd3', keys: '' },
      body: () => <Shape {...p} />,
    },
    {
      ...{ id: 'walls', icon: 'layers', title: 'Stěny', sum: sum.walls, view: 're', keys: 'front side' },
      body: () => <Walls {...p} />,
    },
    {
      ...{ id: 'roof', icon: 'roof', title: 'Střecha vikýře', sum: sum.roof, view: 're', keys: 'roof' },
      body: () => <Roof {...p} />,
    },
    {
      ...{ id: 'props', icon: 'contents', title: 'Vlastnosti a výpis', sum: sum.props, view: 'po', keys: '' },
      body: () => <Props {...p} />,
    },
  ];
}
