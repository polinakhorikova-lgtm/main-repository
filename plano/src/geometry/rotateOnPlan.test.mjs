import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const { catalog, makeItem, size } = await server.ssrLoadModule("/src/model.ts");
const { rotateOnPlan } = await server.ssrLoadModule("/src/geometry/rotateOnPlan.ts");

const room = { w: 420, d: 340 };
function rotate(x, y, angle, bounds = room) {
  const sofa = { ...makeItem(catalog[0], x, y), angle };
  const next = { ...sofa, ...rotateOnPlan(sofa, bounds) };
  return [next.x, next.y, next.angle, size(next).w, size(next).d];
}

test("rotation at the bottom wall keeps the sofa inside", () => {
  assert.deepEqual(rotate(150, 250, 0), [150, 130, 90, 90, 210]);
});

test("rotation at the right wall keeps the sofa inside", () => {
  assert.deepEqual(rotate(330, 0, 90), [210, 0, 180, 210, 90]);
});

test("an interior rotation preserves the top-left anchor and wraps the angle", () => {
  assert.deepEqual(rotate(80.5, 75, 270), [80.5, 75, 0, 210, 90]);
});

test("an impossible rotation keeps the last placement", () => {
  assert.deepEqual(rotate(0, 0, 0, { w: 210, d: 90 }), [0, 0, 0, 210, 90]);
});
