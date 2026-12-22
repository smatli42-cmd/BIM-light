// Pohledy připnutého náhledu (maketa panelu trámů, pravidla 1–4): V krovu, Průřez, Bok, u pásku a kleštiny
// jejich schéma; hřeben s vazbami a kopie se ukážou jen při najetí na svá pole. Míry jsou z vybraného trámu
// včetně rozepsaných hodnot.
import { beamSection, DEFAULT_V_ALIGN, type Beam, type Model } from '@bim-light/core';
import type { BeamDefaults } from '../../session/beam-defaults.ts';
import type { BeamMethod, BeamPlaceDefaults } from '../../session/beam-place-defaults.ts';
import { dec1, mm } from '../field-picture/drawing.ts';
import type { Drafts } from '../field-picture/FieldScope.tsx';
import type { Layer } from '../field-picture/Preview.tsx';
import {
  braceView,
  draftBeam,
  newBraceView,
  pictureSlope,
  sectionView,
  sideView,
  trussView,
} from './beam-view.ts';
import { arrayPicture, bracePicture, collarPicture, trussPicture } from './dia-member.ts';
import { sectionPicture, type SectionInput } from './dia-section.ts';
import { sidePicture } from './dia-side.ts';
import { memberPicture } from './picture.ts';
import type { ArrayChoice } from './sections-member.tsx';
import { H_TEXT, V_TEXT } from './texts.ts';

const [W, H] = [249, 150];

function sectionLayer(sec: SectionInput): Layer {
  return {
    id: 'sec',
    tab: 'Průřez',
    svg: () => sectionPicture(sec, { w: 124, h: 128 }),
    legend: (
      <>
        <b>
          {mm(sec.b)} × {mm(sec.h)}
        </b>
        <span>
          osa: {V_TEXT[sec.v]},<br />
          {H_TEXT[sec.hh]}
        </span>
        <span>natočení {dec1(sec.rot)}°</span>
      </>
    ),
  };
}

export function beamLayers(m: Model, beam: Beam, drafts: Drafts, array: ArrayChoice): Layer[] {
  const b = draftBeam(beam, drafts);
  const { width, height } = beamSection(m, b);
  const brace = b.role === 'brace' ? braceView(m, b, drafts) : null;
  const collar = b.role === 'collar' && b.place?.kind === 'collar' ? b.place : null;
  const truss = trussView(m, b);
  const layers: Layer[] = [
    {
      id: 'axo',
      tab: 'V krovu',
      svg: () => memberPicture(b.role, W, H, { sec: [width, height], slope: pictureSlope(b) }),
    },
    sectionLayer(sectionView(m, b)),
    { id: 'side', tab: 'Bok', svg: () => sidePicture(sideView(m, b), W, H) },
  ];
  if (brace) layers.push({ id: 'brace', tab: 'Pásek', svg: () => bracePicture(brace, W, H) });
  if (collar)
    layers.push({
      id: 'collar',
      tab: 'Kleštiny',
      svg: () => collarPicture({ z: drafts['collar-z'] ?? collar.z, slope: 40 }, W, H),
    });
  if (truss)
    layers.push({
      id: 'truss',
      svg: () => trussPicture({ ...truss, along: drafts['truss-along'] ?? truss.along }, W, 62),
    });
  const copies = {
    spacing: drafts['beam-array-spacing'] ?? array.spacing,
    count: Math.max(1, Math.round(drafts['beam-array-count'] ?? array.count)),
  };
  layers.push({ id: 'array', svg: () => arrayPicture(copies, W, 70) });
  return layers;
}

/** Sklon nového trámu na bočním pohledu (délku a místo určí až kliky). */
function newSlope(method: BeamMethod, z1: number, z2: number): number {
  if (method === 'post') return 90;
  if (method === 'rafter') return 40;
  return z1 === z2 ? 0 : z2 > z1 ? 30 : -30;
}

export function newBeamLayers(p: {
  m: Model;
  typeId: string;
  d: BeamDefaults;
  place: BeamPlaceDefaults;
  method: BeamMethod;
  drafts: Drafts;
}): Layer[] {
  const { d, drafts, method, place } = p;
  const type = p.m.beamTypes[p.typeId];
  const [b, h] = [type?.width ?? 100, type?.height ?? 100];
  const v = d.vAlign ?? DEFAULT_V_ALIGN[d.role];
  const [z1, z2] = [drafts['new-beam-start-z'] ?? d.startZ, drafts['new-beam-end-z'] ?? d.endZ];
  const rot = drafts['new-beam-rotation'] ?? d.rotation;
  const slope = newSlope(method, z1, z2);
  const layers: Layer[] = [
    {
      id: 'axo',
      tab: 'V krovu',
      svg: () => memberPicture(d.role, W, H, { sec: [b, h], clicks: true }),
    },
    sectionLayer({ b, h, profile: type?.profile, rot, v, hh: d.hAlign }),
    {
      id: 'side',
      tab: 'Bok',
      svg: () => sidePicture({ slope, z1, z2, length: null, v, h, cutA: null, cutB: null }, W, H),
    },
  ];
  if (method === 'brace') {
    const angle = drafts['beam-brace-angle'] ?? place.braceAngle;
    const foot = drafts['beam-brace-foot'] ?? place.braceFootHeight;
    layers.push({ id: 'brace', tab: 'Pásek', svg: () => bracePicture(newBraceView(angle, foot, h), W, H) });
  }
  return layers;
}
