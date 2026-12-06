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

  return { decideAction };
});
