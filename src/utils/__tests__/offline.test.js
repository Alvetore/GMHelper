import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

it('removes only stale caches belonging to the current registration', async () => {
  const scope = 'https://example.test/GMHelper/';
  const handlers = {};
  const keys = new Set([
    'other-app-v1',
    'gmhelper:https://example.test/GMHelper/preview/:old',
    'gmhelper:https://example.test/other/:old',
  ]);
  const keep = new Set(keys);
  keys.add('gmhelper:' + scope + ':old');
  const self = {
    registration: { scope },
    clients: { claim: vi.fn() },
    addEventListener: (type, handler) => { handlers[type] = handler; },
  };
  const caches = {
    open: async name => {
      keys.add(name);
      return { addAll: vi.fn() };
    },
    keys: async () => [...keys],
    delete: async name => keys.delete(name),
  };

  runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, caches });
  const event = { waitUntil: promise => { event.done = promise; } };
  handlers.install(event);
  await event.done;
  const current = [...keys].at(-1);
  expect(current).toContain('gmhelper:' + scope + ':');
  handlers.activate(event);
  await event.done;
  expect(keys).toEqual(keep.add(current));
  expect(self.clients.claim).toHaveBeenCalledOnce();
});
