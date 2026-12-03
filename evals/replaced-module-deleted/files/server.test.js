import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "./server.js";

test("GET /items returns the items", async () => {
  const server = createServer().listen(0);
  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}/items`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), [
    { id: 1, name: "espresso" },
    { id: 2, name: "latte" },
  ]);
  server.close();
});
