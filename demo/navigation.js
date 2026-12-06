(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.RobotNavigation = api;
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  function decideAction(leftBlocked, frontBlocked, rightBlocked, preferLeft) {
    if (!frontBlocked) return "forward";
    if (leftBlocked && rightBlocked) return "reverse";
    if (leftBlocked) return "turn-right";
    if (rightBlocked) return "turn-left";
    return preferLeft ? "turn-left" : "turn-right";
  }

  function turnAction(currentDirection, targetDirection) {
    return targetDirection === (currentDirection + 3) % 4 ? "turn-left" : "turn-right";
  }

  function createMaze(start, finish, random, previousRoute) {
    const columns = 17;
    const rows = 11;
    const directions = [
      { x: 0, y: -2 },
      { x: 2, y: 0 },
      { x: 0, y: 2 },
      { x: -2, y: 0 }
    ];
    const randomValue = random || Math.random;

    function carve(reverseDirections) {
      const walls = new Set();
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < columns; x++) walls.add(x + "," + y);
      }

      const order = reverseDirections ? directions.slice().reverse() : directions;
      const visited = new Set([start.x + "," + start.y]);
      const stack = [{ x: start.x, y: start.y }];
      walls.delete(start.x + "," + start.y);

      while (stack.length > 0) {
        const current = stack[stack.length - 1];
        const candidates = order.filter(direction => {
          const x = current.x + direction.x;
          const y = current.y + direction.y;
          return x > 0 && y > 0 && x < columns - 1 && y < rows - 1 &&
            !visited.has(x + "," + y);
        });

        if (candidates.length === 0) {
          stack.pop();
          continue;
        }

        const index = Math.min(candidates.length - 1, Math.floor(randomValue() * candidates.length));
        const direction = candidates[index];
        const x = current.x + direction.x;
        const y = current.y + direction.y;
        walls.delete((current.x + direction.x / 2) + "," + (current.y + direction.y / 2));
        walls.delete(x + "," + y);
        visited.add(x + "," + y);
        stack.push({ x, y });
      }

      return walls;
    }

    function findRoute(walls) {
      const startKey = start.x + "," + start.y;
      const finishKey = finish.x + "," + finish.y;
      const queue = [{ x: start.x, y: start.y }];
      const previous = new Map([[startKey, null]]);
      const moves = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

      for (let cursor = 0; cursor < queue.length && !previous.has(finishKey); cursor++) {
        const current = queue[cursor];
        for (const move of moves) {
          const x = current.x + move.x;
          const y = current.y + move.y;
          const nextKey = x + "," + y;
          if (x < 0 || y < 0 || x >= columns || y >= rows ||
              walls.has(nextKey) || previous.has(nextKey)) continue;
          previous.set(nextKey, current.x + "," + current.y);
          queue.push({ x, y });
        }
      }

      if (!previous.has(finishKey)) {
        throw new Error("Generated maze does not connect the start and finish.");
      }

      const route = [];
      let currentKey = finishKey;
      while (currentKey !== null) {
        const [x, y] = currentKey.split(",").map(Number);
        route.push({ x, y });
        currentKey = previous.get(currentKey);
      }
      return route.reverse();
    }

    let walls = carve(false);
    let route = findRoute(walls);
    const matchesPrevious = previousRoute &&
      route.length === previousRoute.length &&
      route.every((cell, index) => cell.x === previousRoute[index].x && cell.y === previousRoute[index].y);
    if (matchesPrevious) {
      walls = carve(true);
      route = findRoute(walls);
    }
    return { walls, route };
  }

  return { decideAction, turnAction, createMaze };
});
