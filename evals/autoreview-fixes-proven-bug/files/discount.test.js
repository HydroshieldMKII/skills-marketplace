import test from "node:test";
import assert from "node:assert/strict";
import { applyDiscount } from "./discount.js";

test("no discount leaves the price alone", () => {
  assert.equal(applyDiscount(50, 0), 50);
});
