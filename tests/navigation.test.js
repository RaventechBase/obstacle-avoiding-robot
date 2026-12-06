const test = require("node:test");
const assert = require("node:assert/strict");
const { decideAction, turnAction, createMaze } = require("../demo/navigation.js");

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

test("turns toward the next maze cell", () => {
  assert.equal(turnAction(1, 0), "turn-left");
  assert.equal(turnAction(1, 2), "turn-right");
  assert.equal(turnAction(1, 3), "turn-right");
});

test("generates a perfect maze with an open route from start to finish", () => {
  const start = { x: 1, y: 5 };
  const finish = { x: 15, y: 9 };
  const { walls, route } = createMaze(start, finish, () => 0.4);

  assert.deepEqual(route[0], start);
  assert.deepEqual(route[route.length - 1], finish);
  assert.equal(new Set(route.map(cell => cell.x + "," + cell.y)).size, route.length);
  assert.equal(17 * 11 - walls.size, 79);
  for (let i = 1; i < route.length; i++) {
    const distance = Math.abs(route[i].x - route[i - 1].x) + Math.abs(route[i].y - route[i - 1].y);
    assert.equal(distance, 1);
    assert.equal(walls.has(route[i].x + "," + route[i].y), false);
  }
});

test("reset generates a different maze and route even when randomness repeats", () => {
  const start = { x: 1, y: 5 };
  const finish = { x: 15, y: 9 };
  const first = createMaze(start, finish, () => 0);
  const next = createMaze(start, finish, () => 0, first.route);

  assert.notDeepEqual(next.route, first.route);
  assert.notDeepEqual(Array.from(next.walls).sort(), Array.from(first.walls).sort());
});

test("the planned route reaches the finish through generated mazes", () => {
  const start = { x: 1, y: 5 };
  const finish = { x: 15, y: 9 };
  const directions = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

  for (let seed = 1; seed <= 8; seed++) {
    let randomState = seed;
    const random = () => {
      randomState = (randomState * 1664525 + 1013904223) >>> 0;
      return randomState / 0x100000000;
    };
    const { walls, route } = createMaze(start, finish, random);
    const robot = { x: start.x, y: start.y, direction: 1 };
    let routeIndex = 0;

    for (let step = 0; step < route.length * 3 && routeIndex < route.length - 1; step++) {
      const next = route[routeIndex + 1];
      const targetDirection = directions.findIndex(direction =>
        robot.x + direction.x === next.x && robot.y + direction.y === next.y);
      if (targetDirection !== robot.direction) {
        robot.direction = turnAction(robot.direction, targetDirection) === "turn-left"
          ? (robot.direction + 3) % 4
          : (robot.direction + 1) % 4;
      } else {
        robot.x = next.x;
        robot.y = next.y;
        routeIndex += 1;
      }
      assert.equal(walls.has(robot.x + "," + robot.y), false);
    }

    assert.deepEqual({ x: robot.x, y: robot.y }, finish, "seed " + seed + " should reach the finish");
  }
});
