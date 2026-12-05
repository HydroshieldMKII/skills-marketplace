import test from "node:test";
import assert from "node:assert/strict";
import { paginate } from "./paginate.js";

test("first page", () => {
  assert.deepEqual(paginate([1, 2, 3, 4, 5], 1, 2), [1, 2]);
});
