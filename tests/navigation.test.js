const test = require("node:test");
const assert = require("node:assert/strict");
const { decideAction } = require("../demo/navigation.js");

test("moves forward when the front path is clear", () => {
  assert.equal(decideAction(false, false, false, true), "forward");
  assert.equal(decideAction(true, false, true, false), "forward");
});

test("chooses the open side when the front is blocked", () => {
  assert.equal(decideAction(true, true, false, true), "turn-right");
  assert.equal(decideAction(false, true, true, false), "turn-left");
});

test("alternates a turn preference when both sides are open", () => {
  assert.equal(decideAction(false, true, false, true), "turn-left");
  assert.equal(decideAction(false, true, false, false), "turn-right");
});

test("reverses when the front and both sides are blocked", () => {
  assert.equal(decideAction(true, true, true, true), "reverse");
});
