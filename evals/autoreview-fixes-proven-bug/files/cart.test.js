import test from "node:test";
import assert from "node:assert/strict";
import { total } from "./cart.js";

test("sums the items", () => {
  assert.equal(total([{ price: 5, quantity: 2 }]), 10);
});
