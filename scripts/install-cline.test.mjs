import test from "node:test";
import assert from "node:assert/strict";
import { skillName } from "./install-cline.mjs";

test("reads the frontmatter name, which may differ from the folder", () => {
  assert.equal(skillName("---\nname: design-taste-frontend\ndescription: x\n---\nbody"), "design-taste-frontend");
  assert.equal(skillName('---\r\ndescription: >\r\n  multi\r\nname: "ponytail-review"\r\n---\r\n'), "ponytail-review");
});

test("returns undefined without a name or frontmatter", () => {
  assert.equal(skillName("---\ndescription: x\n---\n"), undefined);
  assert.equal(skillName("# no frontmatter\nname: x"), undefined);
});
