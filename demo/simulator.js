(function () {
  "use strict";

  const canvas = document.getElementById("arena");
  const context = canvas.getContext("2d");
  const columns = 17;
  const rows = 11;
  const cellSize = 40;
  const start = { x: 1, y: 5, direction: 1 };
  const finish = { x: 15, y: 9 };
  let walls = new Set();
  let route = [];
  let routeCells = new Set();
  let routeIndex = 0;
  const directions = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
  const directionNames = ["north", "east", "south", "west"];
  let robot;
  let running = false;
  let finished = false;
  let timer = null;
  let interval = 640;

  function key(x, y) { return x + "," + y; }
  function blocked(x, y) { return x < 0 || y < 0 || x >= columns || y >= rows || walls.has(key(x, y)); }

  function sense() {
    const forward = directions[robot.direction];
    const left = directions[(robot.direction + 3) % 4];
    const right = directions[(robot.direction + 1) % 4];
    return {
      left: blocked(robot.x + left.x, robot.y + left.y),
      front: blocked(robot.x + forward.x, robot.y + forward.y),
      right: blocked(robot.x + right.x, robot.y + right.y)
    };
  }

  function tick() {
    if (finished) return;

    const next = route[routeIndex + 1];
    let action = "forward";
    if (!next) {
      finished = true;
    } else {
      const targetDirection = directions.findIndex(direction =>
        robot.x + direction.x === next.x && robot.y + direction.y === next.y);
      if (targetDirection !== robot.direction) {
        action = RobotNavigation.turnAction(robot.direction, targetDirection);
        robot.direction = action === "turn-left"
          ? (robot.direction + 3) % 4
          : (robot.direction + 1) % 4;
      } else {
        robot.x = next.x;
        robot.y = next.y;
        routeIndex += 1;
        finished = routeIndex === route.length - 1;
      }
    }

    if (finished) setRunning(false);
    updateStatus(action, sense());
    if (finished) {
      const runState = document.getElementById("run-state");
      runState.textContent = "FINISH REACHED";
      runState.classList.add("complete");
      document.getElementById("action").textContent = "Goal reached";
      document.getElementById("message").textContent = "Finish reached! Reset to run again.";
      document.getElementById("run").disabled = true;
      document.getElementById("step").disabled = true;
    }
    draw();
  }

  function updateStatus(action, sensors) {
    const labels = { forward: "Moving forward", "turn-left": "Turning left", "turn-right": "Turning right", reverse: "Reversing" };
    document.getElementById("action").textContent = labels[action];
    for (const side of ["left", "front", "right"]) {
      const sensor = document.getElementById("sensor-" + side);
      sensor.classList.toggle("blocked", sensors[side]);
      sensor.querySelector("strong").textContent = sensors[side] ? "Blocked" : "Clear";
    }
    document.getElementById("message").textContent = "Heading " + directionNames[robot.direction] + " · position " + (robot.x + 1) + ", " + (robot.y + 1);
  }

  function draw() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#111b22";
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        context.fillStyle = "#19262f";
        context.fillRect(x * cellSize + 1, y * cellSize + 1, cellSize - 2, cellSize - 2);
        if (routeCells.has(key(x, y))) {
          context.fillStyle = "#1c3c32";
          context.fillRect(x * cellSize + 2, y * cellSize + 2, cellSize - 4, cellSize - 4);
          context.strokeStyle = "#2c7156";
          context.strokeRect(x * cellSize + 4, y * cellSize + 4, cellSize - 8, cellSize - 8);
        }
        if (walls.has(key(x, y))) {
          context.fillStyle = "#61717c";
          context.beginPath();
          context.roundRect(x * cellSize + 5, y * cellSize + 5, cellSize - 10, cellSize - 10, 6);
          context.fill();
          context.fillStyle = "#84939c";
          context.fillRect(x * cellSize + 10, y * cellSize + 9, cellSize - 20, 3);
        }
      }
    }
    const readings = sense();
    const forward = directions[robot.direction];
    const left = directions[(robot.direction + 3) % 4];
    const right = directions[(robot.direction + 1) % 4];
    const sensorCells = [
      { x: robot.x + left.x, y: robot.y + left.y, blocked: readings.left },
      { x: robot.x + forward.x, y: robot.y + forward.y, blocked: readings.front },
      { x: robot.x + right.x, y: robot.y + right.y, blocked: readings.right }
    ];
    for (const sensor of sensorCells) {
      if (sensor.x < 0 || sensor.y < 0 || sensor.x >= columns || sensor.y >= rows) continue;
      context.fillStyle = sensor.blocked ? "#9a4540aa" : "#dfb75a55";
      context.fillRect(sensor.x * cellSize + 3, sensor.y * cellSize + 3, cellSize - 6, cellSize - 6);
    }

    drawMarker(start, "#43d5a5", "S");
    drawMarker(finish, "#f0bf65", "F");

    const centerX = robot.x * cellSize + cellSize / 2;
    const centerY = robot.y * cellSize + cellSize / 2;
    context.save();
    context.translate(centerX, centerY);
    context.rotate(robot.direction * Math.PI / 2);
    context.fillStyle = "#43d5a5";
    context.beginPath();
    context.moveTo(0, -15);
    context.lineTo(13, 12);
    context.lineTo(0, 7);
    context.lineTo(-13, 12);
    context.closePath();
    context.fill();
    context.fillStyle = "#d3fff0";
    context.beginPath();
    context.arc(0, 0, 3, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawMarker(point, color, label) {
    const centerX = point.x * cellSize + cellSize / 2;
    const centerY = point.y * cellSize + cellSize / 2;
    context.fillStyle = "#101820";
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(centerX, centerY, 12, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = color;
    context.font = "bold 13px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(label, centerX, centerY);
  }

  function setRunning(value) {
    if (value && finished) return;
    running = value;
    clearInterval(timer);
    timer = running ? setInterval(tick, interval) : null;
    document.getElementById("run").querySelector("span").textContent = running ? "Pause" : "Start";
    document.getElementById("run").firstChild.textContent = running ? "Ⅱ " : "▶ ";
    document.getElementById("run-state").textContent = running ? "RUNNING" : "PAUSED";
    document.getElementById("run-state").classList.toggle("running", running);
    document.getElementById("run-state").classList.remove("complete");
  }

  function reset() {
    finished = false;
    document.getElementById("run").disabled = false;
    document.getElementById("step").disabled = false;
    setRunning(false);
    const maze = RobotNavigation.createMaze(start, finish, Math.random, route);
    walls = maze.walls;
    route = maze.route;
    routeCells = new Set(route.map(cell => key(cell.x, cell.y)));
    routeIndex = 0;
    robot = { x: start.x, y: start.y, direction: start.direction };
    document.getElementById("action").textContent = "Ready";
    document.getElementById("message").textContent = "Start the simulation or step through one decision at a time.";
    updateSensorDisplay();
    draw();
  }

  function updateSensorDisplay() {
    const sensors = sense();
    for (const side of ["left", "front", "right"]) {
      const sensor = document.getElementById("sensor-" + side);
      sensor.classList.toggle("blocked", sensors[side]);
      sensor.querySelector("strong").textContent = sensors[side] ? "Blocked" : "Clear";
    }
  }

  document.getElementById("run").addEventListener("click", () => setRunning(!running));
  document.getElementById("step").addEventListener("click", () => { if (!running) tick(); });
  document.getElementById("reset").addEventListener("click", reset);
  document.getElementById("speed").addEventListener("input", event => {
    interval = 640 / Number(event.target.value);
    document.getElementById("speed-value").textContent = Number(event.target.value).toFixed(1) + "×";
    if (running) setRunning(true);
  });
  canvas.addEventListener("click", event => {
    const bounds = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - bounds.left) * canvas.width / bounds.width / cellSize);
    const y = Math.floor((event.clientY - bounds.top) * canvas.height / bounds.height / cellSize);
    if (x < 0 || y < 0 || x >= columns || y >= rows) return;
    if ((x === start.x && y === start.y) || (x === finish.x && y === finish.y)) return;
    if (routeCells.has(key(x, y))) return;
    if (x === robot.x && y === robot.y) return;
    const cell = key(x, y);
    if (walls.has(cell)) walls.delete(cell);
    else walls.add(cell);
    updateSensorDisplay();
    draw();
  });

  reset();
})();
