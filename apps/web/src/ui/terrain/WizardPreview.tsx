// Náhled vybraného okolí ve 3D (maketa PR1 vpravo): stejná vrstva terénu jako ve 3D okně, jen pevný pohled.
import { useEffect, useRef } from 'preact/hooks';
import {
  AmbientLight,
  DirectionalLight,
  PerspectiveCamera,
  Scene,
  Sphere,
  Vector3,
  WebGLRenderer,
} from 'three';
import { gridBox, gridRange, TERRAIN_COLORS, terrainShape, type GridSource } from '@bim-light/core';
import { TerrainLayer, type TerrainContent } from '../../view3d/terrain-layer.ts';
import type { Photo } from './wizard-data.ts';

class Preview {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(26, 1, 1, 5000);
  private readonly renderer: WebGLRenderer;
  private readonly layer = new TerrainLayer(() => this.draw());

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(window.devicePixelRatio || 1);
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    const sun = new DirectionalLight(0xffffff, 1.8);
    sun.position.set(-1, -0.6, 1.6);
    this.scene.add(new AmbientLight(0xffffff, 1.6), sun, this.layer.group);
    this.camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    this.camera.up.set(0, 0, 1);
  }

  show(content: TerrainContent) {
    this.layer.set(content);
    const ball = this.layer.bounds().getBoundingSphere(new Sphere());
    const far = ball.radius * 3;
    this.camera.position.copy(ball.center).addScaledVector(new Vector3(0.35, -0.75, 0.62).normalize(), far);
    this.camera.lookAt(ball.center);
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  private draw() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.layer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/** Kus terénu pro náhled: počátek uprostřed výřezu, vrstevnice po 2 m, aby byly v malém obrázku čitelné. */
function previewContent(grid: GridSource, photo: Photo | null): TerrainContent {
  const b = gridBox(grid);
  const georef = {
    sjtskY: -(b.x0 + b.x1) / 2,
    sjtskX: -(b.y0 + b.y1) / 2,
    rotationDeg: 0,
    elevationBpv: Math.floor(gridRange(grid)?.min ?? 0),
  };
  const site = {
    id: '',
    parcels: [],
    images: [],
    terrain: { id: '', status: 'existing' as const, sources: [grid] },
  };
  const shape = terrainShape({ site, georef, places: [], planes: [], zMin: -Infinity, zMax: Infinity, interval: 2000, major: 5 }); // prettier-ignore
  const { surface, soil, contour, contourOnPhoto, parcel } = TERRAIN_COLORS;
  return {
    shape,
    georef,
    colors: { surface, soil, parcel, contour: photo ? contourOnPhoto : contour, opacity: 1 },
    photo: photo && { ...photo, origin: 'cuzk', fetched: grid.fetched },
    contours: true,
    parcels: false,
  };
}

export function WizardPreview({ grid, photo }: { grid: GridSource | null; photo: Photo | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const preview = useRef<Preview | null>(null);
  // Při tažení rámečku se obrázek přepočítá až po chvíli klidu, jinak by tažení brzdil.
  useEffect(() => {
    if (!grid) return;
    const draw = () => {
      if (!canvas.current) return;
      try {
        preview.current ??= new Preview(canvas.current);
        preview.current.show(previewContent(grid, photo));
      } catch {
        // Bez WebGL zůstane prázdné pole, čísla pod ním platí dál.
      }
    };
    const timer = setTimeout(draw, preview.current ? 150 : 0);
    return () => clearTimeout(timer);
  }, [grid, photo]);
  useEffect(() => () => preview.current?.dispose(), []);
  return (
    <div class="tw-preview" data-testid="terrain-preview">
      <canvas ref={canvas} aria-label="Náhled terénu ve 3D" />
      {!grid && <span>Náhled se ukáže po stažení.</span>}
    </div>
  );
}
