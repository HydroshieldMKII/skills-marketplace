import test from "node:test";
import assert from "node:assert/strict";
import { getItems } from "./store-v1.js";

test("getItems calls back with the items", (t, done) => {
  getItems((err, items) => {
    assert.equal(err, null);
    assert.equal(items.length, 2);
    done();
  });
});
