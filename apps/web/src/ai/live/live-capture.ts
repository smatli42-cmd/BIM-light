// Snímek plátna pro AI (nástroj app_capture, navrh-most-nazivo část 3 a 4, M2): PNG toho, co vidí uživatel –
// 2D okno půdorysu po překreslení (výběr, úchopy, kóty), 3D okno vykreslené na požádání a přečtené ve stejném
// snímku. Delší strana nejvýš 1 600 px (jako kresba v okně AI, ai/svg-png.ts). Pohled se tu nemění – když
// cíl není vidět, AI dostane radu app_view.
import { CAPTURE_MAX_PX, type LiveCapture, type ToolReply } from '@bim-light/core';
import { windowSection, windowSite } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { active3d, view3d } from '../../view3d/state.ts';
import { in3D } from './live-state.ts';
import { planKey, waitSurface } from './live-surfaces.ts';

const fail = (code: string, message: string): ToolReply => ({ ok: false, error: { code, message } });

/** Rozměr snímku: poměr stran zachovaný, delší strana nejvýš `max` px. */
export function captureSize(width: number, height: number, max: number): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(width, height, 1));
  return { w: Math.max(1, Math.round(width * k)), h: Math.max(1, Math.round(height * k)) };
}

/** Řez, situace nebo půdorys, který okno ukazuje. */
const viewIn = (s: Session, i: number) =>
  windowSection(s, i) ?? windowSite(s, i) ?? s.model.views[s.windows[i]?.viewId ?? ''];

type Target = { key: string; kind: '2d' | '3d'; index: number } | { error: ToolReply };

const NO_3D = fail('no-3d', 'Okno 3D není otevřené – nejdřív app_view {"mode": "3d"}.');

/** Které plátno snímat: active / plan / 3d / id pohledu (půdorys, řez, 3D). */
function resolve(s: Session, target: string): Target {
  const solo3d = view3d(s).open && view3d(s).solo;
  const plan = (index: number): Target => ({ key: planKey(index), kind: '2d', index });
  if (target === 'active') return in3D(s) ? { key: '3d', kind: '3d', index: -1 } : plan(s.active);
  if (target === '3d') return view3d(s).open ? { key: '3d', kind: '3d', index: -1 } : { error: NO_3D };
  const hint = (what: string) =>
    fail('not-shown', `${what} – nejdřív app_view {"viewId": "${target}"} (nebo {"mode": "2d"}).`);
  if (target === 'plan')
    return solo3d ? { error: hint('Půdorys teď není vidět, program ukazuje jen 3D') } : plan(s.active);
  if (s.model.views3d[target]) {
    if (!view3d(s).open) return { error: NO_3D };
    if (active3d(s).id !== target) return { error: hint(`3D okno ukazuje jiný 3D pohled než ${target}`) };
    return { key: '3d', kind: '3d', index: -1 };
  }
  if (s.model.views[target] ?? s.model.sections[target]) {
    const i = s.windows.findIndex((_, k) => viewIn(s, k)?.id === target);
    if (i < 0 || solo3d) return { error: hint(`Pohled ${target} není otevřený v žádném okně`) };
    return plan(i);
  }
  return { error: fail('unknown-view', `Pohled ${target} neexistuje (app_state › windows, view)`) };
}

/** Plátno zmenšené na `max` px, s podkladem (průhledná místa bíle) → PNG base64. */
function toPng(src: HTMLCanvasElement, max: number): { png: string; w: number; h: number } {
  const { w, h } = captureSize(src.width, src.height, max);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('canvas 2D není k dispozici');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, 0, 0, w, h);
  return { png: out.toDataURL('image/png').slice('data:image/png;base64,'.length), w, h };
}

/** Popis snímku: pohled, podlaží, měřítko (ve 3D bez měřítka), počet vybraných. */
function caption(
  s: Session,
  kind: '2d' | '3d',
  index: number,
): Omit<LiveCapture, 'png' | 'width' | 'height'> {
  const selection = s.selection.ids().length;
  if (kind === '3d') {
    const v = active3d(s);
    return { kind, view: { id: v.id, name: v.name }, storey: null, scale: null, selection };
  }
  const v = viewIn(s, index);
  const storey = v && 'storeyId' in v ? (s.model.storeys[v.storeyId]?.name ?? null) : null;
  return { kind, view: { id: v?.id ?? '', name: v?.name ?? '' }, storey, scale: v?.scale ?? null, selection };
}

export async function liveCapture(s: Session, args: Record<string, unknown>): Promise<ToolReply> {
  const target = typeof args['target'] === 'string' ? args['target'] : 'active';
  const asked = typeof args['maxSize'] === 'number' ? args['maxSize'] : CAPTURE_MAX_PX;
  const max = Math.max(200, Math.min(CAPTURE_MAX_PX, Math.round(asked)));
  const t = resolve(s, target);
  if ('error' in t) return t.error;
  const surface = await waitSurface(s, t.key, t.kind === '2d' ? windowSection(s, t.index)?.id : undefined);
  if (!surface) return fail('no-canvas', 'Plátno pohledu se nevykreslilo (okno je zavřené nebo skryté).');
  const canvas = surface.draw();
  if (!canvas.width || !canvas.height)
    return fail('no-canvas', 'Plátno má nulovou velikost (okno je skryté).');
  const { png, w, h } = toPng(canvas, max);
  const data: LiveCapture = { png, width: w, height: h, ...caption(s, t.kind, t.index) };
  return { ok: true, data };
}
