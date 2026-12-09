// Skutečné spojení klienta MCP se serverem přes stdio (jako Claude Code): spuštění spouštěče, seznam nástrojů
// a jedno volání. Bez sítě.
import { mkdtempSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const P = 'navrh-schodiste-2 / K0 (most k AI)';
const BIN = fileURLToPath(new URL('../bin/bim-light-mcp.mjs', import.meta.url));

/** Poslouchá někdo na portu 127.0.0.1? */
const listening = (port: number) =>
  new Promise<boolean>((resolve) => {
    const s = connect(port, '127.0.0.1');
    s.once('connect', () => resolve(!!s.destroy()));
    s.once('error', () => resolve(false));
  });

describe(`${P}: server přes stdio`, () => {
  it(`${P}: klient MCP se připojí, vidí nástroje a pokyny, založí projekt z ukázky`, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bim-stdio-'));
    const client = new Client({ name: 'test', version: '0.0.0' });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [BIN],
        stderr: 'ignore',
        // Most naživo na testovacím portu (neobsadí porty mostu uživatele).
        env: { ...(process.env as Record<string, string>), BIM_LIGHT_LIVE_PORTS: '17391' },
      }),
    );
    try {
      expect(client.getInstructions()).toMatch(/stair_context/);
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name)).toContain('stair_create');
      const path = join(dir, 'hala.bim').replace(/\\/g, '/');
      const r = await client.callTool({
        name: 'project_open',
        arguments: { path, create: true, sample: 'schodiste-ai-hala' },
      });
      expect(r.isError).toBeFalsy();
      const text = (r.content as { type: string; text: string }[])[0]?.text ?? '';
      expect(JSON.parse(text)).toMatchObject({
        created: true,
        summary: { name: 'Schodiště K0 – prázdná hala pro zkoušku s AI (Claude Code přes MCP)' },
      });
      // navrh-most-nazivo / port na požádání: práce se souborem port mostu naživo neotevře, app_list ano.
      expect(await listening(17391)).toBe(false);
      const list = await client.callTool({ name: 'app_list', arguments: {} });
      expect((list.content as { text: string }[])[0]?.text).toMatch(/"port":17391/);
      expect(await listening(17391)).toBe(true);
    } finally {
      await client.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
