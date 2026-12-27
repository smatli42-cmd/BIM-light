// Grafika na dílcích nábytku v IFC (navrh-atyp-nabytek-2 3.12, atyp A6): každý piktogram, text a logo = IfcAnnotation
// s barevnými ploškami před deskou, přiřazená ke svému kusu (IfcRelAssignsToProduct). Potisk z PNG nese obrázek
// v souboru (IfcSurfaceStyleWithTextures, IfcBlobTexture). Provedení, rozměr a soubor jsou v sadě BIMlight_Graphic –
// předponu Pset_ si norma vyhrazuje pro vlastní sady.
import {
  cabinetDecals,
  decalMeshes,
  fromBase64,
  graphicDepth,
  graphicLabel,
  graphicsOf,
  TECHNIQUES,
  type Cabinet,
  type DecalMesh,
  type GraphicFitting,
  type Id,
  type Model,
} from '@bim-light/core';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import { textProp, writeProps } from './props.ts';
import { bool, en, int, real, str, typed, type Raw } from './step.ts';
import { SurfaceStyles } from './surface-style.ts';

type Storeys = ReadonlyMap<Id, { placement: Raw; elevation: number }>;

class GraphicWriter {
  readonly byStorey = new Map<Id, Raw[]>();
  private readonly styles: SurfaceStyles;
  private readonly textures = new Map<string, readonly [Raw, Raw]>();

  constructor(
    private readonly c: IfcContext,
    private readonly m: Model,
  ) {
    this.styles = new SurfaceStyles(c);
  }

  /** Obrázek PNG v souboru a styl povrchu s ním; stejný obrázek jednou. */
  private texture(data: string, name: string): readonly [Raw, Raw] {
    const have = this.textures.get(data);
    if (have) return have;
    const { w } = this.c;
    const bytes = fromBase64(data.slice(data.indexOf(',') + 1)) ?? new Uint8Array();
    let hex = '';
    for (const b of bytes) hex += b.toString(16).padStart(2, '0');
    // Dvojková data STEP: první číslice = počet nevyužitých bitů.
    const code = { raw: `"0${hex.toUpperCase()}"` };
    const blob = w.add('IfcBlobTexture', [bool(false), bool(false), null, null, null, str('PNG'), code]);
    const style = w.add('IfcSurfaceStyle', [
      str(name),
      en('BOTH'),
      [w.add('IfcSurfaceStyleWithTextures', [[blob]])],
    ]);
    this.textures.set(data, [blob, style]);
    return [blob, style];
  }

  private faceSet(k: DecalMesh, z0: number, name: string): Raw {
    const { w } = this.c;
    const list = w.add('IfcCartesianPointList3D', [k.points.map((p) => [p.x, p.y, p.z - z0])]);
    const tris = Array.from({ length: k.points.length / 3 }, (_, i) => [1, 2, 3].map((j) => int(3 * i + j)));
    const set = w.add('IfcTriangulatedFaceSet', [list, null, bool(false), tris, null]);
    if (!k.image || !k.uv) {
      this.styles.apply(set, { name: `Grafika ${k.color}`, color: k.color, opacity: 1 });
      return set;
    }
    const [blob, style] = this.texture(k.image, name);
    const { uv } = k;
    const pairs = k.points.map((_, i) => [uv[2 * i] ?? 0, uv[2 * i + 1] ?? 0]);
    const coords = w.add('IfcTextureVertexList', [pairs]);
    w.add('IfcIndexedTriangleTextureMap', [[blob], set, coords, tris]);
    w.add('IfcStyledItem', [set, [style], null]);
    return set;
  }

  private props(key: string, e: Raw, f: GraphicFitting, board: string) {
    const { graphic: g } = f;
    const { w } = this.c;
    const length = (name: string, v: number) =>
      v > 0
        ? [
            w.add('IfcPropertySingleValue', [
              str(name),
              null,
              typed('IFCPOSITIVELENGTHMEASURE', { raw: real(v) }),
              null,
            ]),
          ]
        : [];
    writeProps(this.c, `${key}/pset`, e, 'BIMlight_Graphic', [
      ...textProp(this.c, 'Technique', TECHNIQUES[g.technique].name),
      ...textProp(this.c, 'Board', board),
      ...textProp(this.c, 'Content', graphicLabel(this.m, g)),
      ...textProp(this.c, 'Color', g.color),
      ...length('Width', g.width),
      ...length('Height', g.height),
      ...length('Depth', graphicDepth(g)),
      ...length('ToolDiameter', g.technique === 'mill' ? (g.tool ?? 3) : 0),
    ]);
  }

  /** Grafiky jedné skříně `piece`. */
  write(c: Cabinet, piece: Raw, st: { placement: Raw; elevation: number }): void {
    const { w } = this.c;
    const decals = [...cabinetDecals(this.m, c).values()].flat();
    const made = graphicsOf(c).flatMap(({ f, b }) => {
      const d = decals.find((x) => x.id === `fit:${f.id}`);
      const meshes = d ? decalMeshes(d).filter((k) => k.points.length) : [];
      if (!meshes.length) return [];
      const label = graphicLabel(this.m, f.graphic);
      const items = meshes.map((k) => this.faceSet(k, st.elevation, label));
      const body = w.add('IfcShapeRepresentation', [this.c.body, str('Body'), str('Tessellation'), items]);
      const key = `${c.id}/graphic/${f.id}`;
      const e = w.add('IfcAnnotation', [
        str(derivedGlobalId(key)),
        null,
        str(`Grafika ${label}`),
        str(`${b.name}, ${TECHNIQUES[f.graphic.technique].name}`),
        str('Grafika na dílci'),
        placement(this.c, st.placement, { x: 0, y: 0, z: 0 }),
        w.add('IfcProductDefinitionShape', [null, null, [body]]),
      ]);
      this.props(key, e, f, b.name);
      return [e];
    });
    if (!made.length) return;
    const gid = str(derivedGlobalId(`${c.id}/graphics`));
    w.add('IfcRelAssignsToProduct', [gid, null, null, null, made, null, piece]);
    this.byStorey.set(c.storeyId, [...(this.byStorey.get(c.storeyId) ?? []), ...made]);
  }
}

/** Zapíše grafiku skříní, které v souboru jsou (`pieces`). */
export function writeGraphics(c: IfcContext, m: Model, pieces: ReadonlyMap<Id, Raw>, storeys: Storeys) {
  const writer = new GraphicWriter(c, m);
  for (const x of Object.values(m.cabinets ?? {})) {
    const [piece, st] = [pieces.get(x.id), storeys.get(x.storeyId)];
    if (!piece || !st || !graphicsOf(x).length) continue;
    // Kus sám už zapsaný je; vadná grafika ho nevynechá, jen se ohlásí.
    try {
      writer.write(x, piece, st);
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      c.report.skipped.push({ kind: 'cabinet', id: x.id, reason: `grafika: ${why}` });
    }
  }
  return { byStorey: writer.byStorey, byType: new Map<string, { type: Raw; els: Raw[] }>() };
}
