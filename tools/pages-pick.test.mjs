import { describe, expect, it } from 'vitest';
import { pickRun } from './pages-pick.mjs';

const artifact = (runId, branch, extra = {}) => ({
  expired: false,
  workflow_run: { id: runId, head_branch: branch, repository_id: 1, head_repository_id: 1 },
  ...extra,
});

describe('navrh-rychlejsi-prace 2.2: web se skládá z posledního otestovaného sestavení main a nahled', () => {
  it('navrh-rychlejsi-prace 2.2: rozhoduje nejnovější běh, ne pozdější nahrání staršího', () => {
    const list = [artifact(10, 'main'), artifact(12, 'main'), artifact(11, 'main')];
    expect(pickRun(list, 'main')).toBe(12);
  });
  it('navrh-rychlejsi-prace 2.2: sestavení jiné větve se nepoužije', () => {
    expect(pickRun([artifact(10, 'main'), artifact(20, 'nahled')], 'main')).toBe(10);
  });
  it('navrh-rychlejsi-prace 2.2: vypršelé sestavení se přeskočí', () => {
    const list = [artifact(10, 'main'), artifact(11, 'main', { expired: true })];
    expect(pickRun(list, 'main')).toBe(10);
  });
  it('navrh-rychlejsi-prace 2.2: sestavení z cizí kopie repa (fork) na web nesmí', () => {
    const fork = artifact(99, 'main');
    fork.workflow_run.head_repository_id = 2;
    expect(pickRun([artifact(10, 'main'), fork], 'main')).toBe(10);
  });
  it('navrh-rychlejsi-prace 2.2: bez sestavení větve nevrátí nic', () => {
    expect(pickRun([artifact(10, 'main')], 'nahled')).toBeNull();
  });
});
