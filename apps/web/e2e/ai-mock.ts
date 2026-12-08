// Náhrada API Claude pro e2e okna AI (K6): page.route místo sítě, žádné klíče (KEY je jen zástupný text).
// Běží skutečné SDK v prohlížeči; odpovědi ve tvaru Messages API, požadavky se zapamatují ke kontrole.
import { expect, type Page } from './base.ts';

export const KEY = 'nahrada-klice-e2e';
const API = 'https://api.anthropic.com/**';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
};

export type Turn = { text?: string; tools?: { name: string; input: unknown }[] };
export type Reply = Turn | { status: number; body: unknown };

function message(turn: Turn, n: number) {
  return {
    id: `msg_${n}`,
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-5',
    content: [
      ...(turn.text ? [{ type: 'text', text: turn.text }] : []),
      ...(turn.tools ?? []).map((t, i) => ({
        type: 'tool_use',
        id: `toolu_${n}_${i}`,
        name: t.name,
        input: t.input,
      })),
    ],
    stop_reason: turn.tools?.length ? 'tool_use' : 'end_turn',
    stop_sequence: null,
    usage: {
      input_tokens: 1200,
      output_tokens: 150,
      cache_read_input_tokens: 0,
      cache_creation_input_tokens: 0,
    },
  };
}

export interface Seen {
  bodies: { tools: { name: string }[]; messages: unknown[]; model: string }[];
  keys: (string | undefined)[];
}

/** Náhrada API: odpovědi ze skriptu popořadě; zapamatuje si požadavky. */
export async function mockApi(page: Page, script: (n: number) => Reply | Promise<Reply>): Promise<Seen> {
  const seen: Seen = { bodies: [], keys: [] };
  await page.route(API, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    seen.bodies.push(req.postDataJSON());
    seen.keys.push((await req.allHeaders())['authorization']);
    const out = await script(seen.bodies.length);
    const n = seen.bodies.length;
    const body = 'status' in out ? out.body : message(out, n);
    // Přerušený požadavek prohlížeč už zrušil – odpověď nemá kam dojít.
    await route
      .fulfill({
        status: 'status' in out ? out.status : 200,
        headers: CORS,
        contentType: 'application/json',
        body: JSON.stringify(body),
      })
      .catch(() => undefined);
  });
  return seen;
}

export async function start(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schodiste-ai-okno&ai');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().storeys).length > 1);
  await expect(page.getByTestId('ai-panel')).toBeVisible();
  await expect(page.getByTestId('ai-setup')).toBeVisible();
  await page.getByTestId('ai-key-input').fill(KEY);
  await page.getByTestId('ai-key-save').click();
  await expect(page.getByTestId('ai-setup')).toHaveCount(0);
  return page.evaluate(() => {
    const s = window.__bim!.query('project.summary', {}) as { storeys: { id: string }[] };
    return s.storeys[0]!.id;
  });
}

export const stairCount = (page: Page) =>
  page.evaluate(() => Object.keys(window.__bim!.model().stairs).length);

export async function ask(page: Page, text: string) {
  await page.getByTestId('ai-input').fill(text);
  await page.getByTestId('ai-input').press('Enter');
}
