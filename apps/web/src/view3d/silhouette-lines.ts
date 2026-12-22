// Silueta oblých těles ve 3D (STAV-tvary-3d S): oblý povrch nemá vyznačené hrany, jeho obrys závisí na směru
// pohledu. Každá hrana sítě jde na kartu jednou i s normálami obou sousedních trojúhelníků a shader při každém
// snímku ukáže jen ty, kde se jedna plocha dívá k pozorovateli a druhá od něj. Při otáčení se tak nic
// nepočítá ani neposílá; perspektiva i axonometrie mají týž výpočet.
import { contourEdges, nextCorner, type Contour } from '@bim-light/core';
import { BufferAttribute, BufferGeometry, type LineBasicMaterial } from 'three';

export type { Contour };

/** Přesah zaoblené hrany přes začátek obrysu (podíl druhé normály). */
const OVERLAP = 0.03;

/** Geometrie hran oblých těles prvku (mm × `unit`) pro materiál se shaderem siluety. */
export function contourGeometry(meshes: readonly Contour[], unit: number): BufferGeometry {
  const data = meshes.map(contourEdges);
  const rounded = meshes.flatMap((m) => m.rounded ?? []);
  const count = data.reduce((s, d) => s + 6 * d.edges.length, 0) + rounded.length / 2;
  const [position, normal, normalB] = [0, 1, 2].map(() => new Float32Array(count)) as [
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  let at = 0;
  for (const { pos, twin, normals, edges } of data)
    for (const i of edges) {
      const [a, b] = [3 * Math.floor(i / 3), 3 * Math.floor((twin[i] as number) / 3)];
      for (const end of [i, nextCorner(i)])
        for (let k = 0; k < 3; k++, at++) {
          position[at] = (pos[3 * end + k] as number) * unit;
          normal[at] = normals[a + k] as number;
          normalB[at] = normals[b + k] as number;
        }
    }
  // Zaoblená hrana se kreslí právě tam, kde silueta ne – stejný shader s obrácenou druhou normálou. Obě plochy se
  // k sobě kousek nakloní, aby mezi koncem hrany a začátkem obrysu v rohu nezbyla mezera.
  for (let i = 0; i < rounded.length; i += 12)
    for (const end of [i, i + 3])
      for (let k = 0; k < 3; k++, at++) {
        position[at] = (rounded[end + k] as number) * unit;
        const [a, b] = [rounded[i + 6 + k] as number, rounded[i + 9 + k] as number];
        normal[at] = a + OVERLAP * b;
        normalB[at] = -(b + OVERLAP * a);
      }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(position, 3));
  geo.setAttribute('normal', new BufferAttribute(normal, 3));
  geo.setAttribute('normalB', new BufferAttribute(normalB, 3));
  return geo;
}

/** Hrana mimo siluetu se odsune za konec zorného pole (z > w), takže se vůbec nerastruje. */
const SHADER = `#include <project_vertex>
	vec3 toEye = isPerspectiveMatrix( projectionMatrix ) ? - mvPosition.xyz : vec3( 0.0, 0.0, 1.0 );
	if ( dot( normalMatrix * normal, toEye ) * dot( normalMatrix * normalB, toEye ) > 0.0 )
		gl_Position.z = 2.0 * gl_Position.w;`;

/** Z obyčejné čáry udělá čáru siluety (barva, síla i ořez zůstanou). */
export function asContour(m: LineBasicMaterial): LineBasicMaterial {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = `attribute vec3 normalB;\n${sh.vertexShader.replace('#include <project_vertex>', SHADER)}`;
  };
  m.customProgramCacheKey = () => 'contour-line';
  return m;
}
