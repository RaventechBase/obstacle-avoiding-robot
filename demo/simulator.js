(function () {
  "use strict";

  const canvas = document.getElementById("arena");
  const context = canvas.getContext("2d");
  const columns = 17;
  const rows = 11;
  const cellSize = 40;
  const initialWalls = [
    "4,1", "4,2", "4,3", "4,4", "4,5", "4,7", "4,8", "4,9",
    "8,0", "8,1", "8,2", "8,3", "8,5", "8,6", "8,7",
    "12,3", "12,4", "12,5", "12,6", "12,7", "12,9",
    "6,8", "7,8", "10,2", "11,2", "14,1", "14,2", "2,7"
  ];
  let walls = new Set(initialWalls);
  const start = { x: 1, y: 5, direction: 1 };
  const directions = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
  const directionNames = ["north", "east", "south", "west"];
  let robot;
  let running = false;
  let preferLeft = true;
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
    const sensors = sense();
    const action = RobotNavigation.decideAction(sensors.left, sensors.front, sensors.right, preferLeft);
    if (sensors.front && !sensors.left && !sensors.right) preferLeft = !preferLeft;

    if (action === "forward") {
      const forward = directions[robot.direction];
      robot.x += forward.x;
      robot.y += forward.y;
    } else if (action === "turn-left") {
      robot.direction = (robot.direction + 3) % 4;
    } else if (action === "turn-right") {
      robot.direction = (robot.direction + 1) % 4;
    } else {
      robot.x = Math.max(0, Math.min(columns - 1, robot.x - directions[robot.direction].x));
      robot.y = Math.max(0, Math.min(rows - 1, robot.y - directions[robot.direction].y));
    }

    updateStatus(action, sense());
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

  function setRunning(value) {
    running = value;
    clearInterval(timer);
    timer = running ? setInterval(tick, interval) : null;
    document.getElementById("run").querySelector("span").textContent = running ? "Pause" : "Start";
    document.getElementById("run").firstChild.textContent = running ? "Ⅱ " : "▶ ";
    document.getElementById("run-state").textContent = running ? "RUNNING" : "PAUSED";
    document.getElementById("run-state").classList.toggle("running", running);
  }

  function reset() {
    setRunning(false);
    walls = new Set(initialWalls);
    robot = { x: start.x, y: start.y, direction: start.direction };
    preferLeft = true;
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
    if (x === robot.x && y === robot.y) return;
    const cell = key(x, y);
    if (walls.has(cell)) walls.delete(cell);
    else walls.add(cell);
    updateSensorDisplay();
    draw();
  });

  reset();
})();
