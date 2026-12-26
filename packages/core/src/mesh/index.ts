// Síť trojúhelníků jako těleso (navrh-3d-tvary, T1): data, plášť z prstenců, kontrola, řez, silueta, hloubka, 3D.
export * from './types.ts';
export { rimBand, skin, type RingIndex, type SkinEnds } from './skin.ts';
export { cleanRing, sampleRing, turnAt } from './ring-sample.ts';
export { insetRing, samePoint } from './ring-inset.ts';
export { flipTriangles, isClosedMesh, meshProblem, meshVolume, outwardMesh } from './check.ts';
export { mapMesh, pointsBox } from './transform.ts';
export { cutMesh } from './plane-cut.ts';
export { meshSilhouette } from './silhouette.ts';
export { rayDepth, type RayDepth } from './ray-depth.ts';
export { visibleEdges } from './visible-edges.ts';
export { exposedArea, filledVolume } from './exposed.ts';
export { insideTest, type InsideTest } from './inside.ts';
export { facesMesh, meshEdges, triangleNormals } from './crease.ts';
export {
  onSolidKernelWanted,
  setSolidKernel,
  solidKernel,
  solidKernelVersion,
  type SolidKernel,
} from './kernel.ts';
export { manifoldKernel, type ManifoldModule } from './manifold-kernel.ts';
export { subtractMeshes, type Subtraction } from './subtract.ts';
export { contourEdges, nextCorner, type Contour, type ContourEdges } from './contour-edges.ts';
export { edges3d, type Edges3d } from './edges-3d.ts';
export { CREASE_DEG, meshBuffers, type MeshBuffers, type MeshPlacement } from './shade.ts';
export { blendMeshes, type Blend } from './blend.ts';
export { trimDetail, type Cord, type TrimDetail } from './seams.ts';
