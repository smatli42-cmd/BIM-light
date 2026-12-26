// Obrázek dílu v knihovně a v hlavě panelu: vlastní šablona svým tvarem, vestavěný předmět kvádry zepředu.
import {
  fullParams,
  partMountOf,
  sourceOf,
  templateFor,
  type CustomTemplate,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { Pic, R } from '../cabinet-panel/draw.tsx';
import { PartPic } from '../cabinet-panel/part-pic.tsx';
import { partPaths, partTemplate } from './part-paths.ts';

const [W, H, PAD] = [76, 50, 6];

/** Ozdoba nebo noha zepředu, jak ji bude vidět na desce. */
function FrontPic({ m, t }: { m: Model; t: CustomTemplate }) {
  const { fills, lines } = partPaths(m, t, {});
  const pts = fills.flatMap((f) => f.flat());
  const [w, h] = [Math.max(1, ...pts.map((p) => p.x)), Math.max(1, ...pts.map((p) => p.y))];
  const k = Math.min((W - 2 * PAD) / w, (H - 2 * PAD) / h);
  const at = (p: Vec2) =>
    `${((W - w * k) / 2 + p.x * k).toFixed(1)} ${((H + h * k) / 2 - p.y * k).toFixed(1)}`;
  const path = (r: readonly Vec2[]) => `M${r.map(at).join('L')}`;
  return (
    <Pic w={W} h={H}>
      {fills.map((f, i) => (
        <path key={i} class="d-soft" fill-rule="evenodd" d={f.map((r) => `${path(r)}Z`).join('')} />
      ))}
      <path class="d-seam" d={lines.map(path).join('')} />
    </Pic>
  );
}

export function DilPic({ m, id }: { m: Model; id: string }) {
  const part = partTemplate(m, id);
  if (part) return partMountOf(part) ? <PartPic m={m} id={id} /> : <FrontPic m={m} t={part} />;
  const source = sourceOf(m, id);
  if (!source) return null;
  const t = templateFor(m, source);
  const shape = t.build(fullParams(t, {}));
  const k = Math.min((W - 2 * PAD) / shape.width, (H - 2 * PAD) / shape.height);
  const [x, y] = [(W - shape.width * k) / 2, (H + shape.height * k) / 2];
  const boxes = [...shape.boxes].sort((a, b) => b.y + b.dy - a.y - a.dy);
  return (
    <Pic w={W} h={H}>
      {boxes.length ? (
        boxes.map((b, i) => (
          <R key={i} x={x + b.x * k} y={y - (b.z + b.dz) * k} w={b.dx * k} h={b.dz * k} c="d-hlf" />
        ))
      ) : (
        <R x={x} y={y - shape.height * k} w={shape.width * k} h={shape.height * k} c="d-hlf" />
      )}
    </Pic>
  );
}
