// Run rules shared by all floors, independent of the generated room coordinates.
global.valleyDungeonFloors = () => Object.keys(global.valleyDungeonRules.floors);

global.valleyDungeonRunRules = {
  gridSize: 4,
  minRooms: 7,
  maxRooms: 8,
  maxSlots: 8,
  slotSpacing: 256,
  teamSize: 4,
  teamRange: 10,
  startDoor: "north",
  landingDepth: 2,
  doorDepth: 3,
  doorBlock: "minecraft:chiseled_deepslate",
  // Behind each door, outside the room: rooms float in void.
  backingBlock: "minecraft:black_concrete",
  runLimitMs: 45 * 60 * 1000,
  offlineLimitMs: 5 * 60 * 1000,
  reminderMs: 1000,
  revives: 3,
  directions: {
    north: { x: 0, z: -1, opposite: "south", yaw: 0 },
    east: { x: 1, z: 0, opposite: "west", yaw: 90 },
    south: { x: 0, z: 1, opposite: "north", yaw: 180 },
    west: { x: -1, z: 0, opposite: "east", yaw: -90 },
  },
};

global.valleyDungeonDrawMap = (rooms, random) => {
  let rules = global.valleyDungeonRunRules;
  let size = Number(rules.gridSize);
  let count = Number(rules.minRooms) + Math.floor(random() * (Number(rules.maxRooms) - Number(rules.minRooms) + 1));
  let start = `${Math.floor(random() * size)},${Math.floor(random() * size)}`;
  let sides = Object.keys(rules.directions);
  let neighbors = (id) => {
    let [x, z] = id.split(",").map(Number);
    let doors = {};
    for (let side of sides) {
      let step = rules.directions[side];
      let nx = x + Number(step.x), nz = z + Number(step.z);
      if (nx >= 0 && nx < size && nz >= 0 && nz < size) doors[side] = `${nx},${nz}`;
    }
    return doors;
  };

  let chosen = new Set([start]);
  let frontier = new Set(Object.values(neighbors(start)));
  while (chosen.size < count) {
    let options = Array.from(frontier);
    let next = options[Math.floor(random() * options.length)];
    frontier.delete(next);
    chosen.add(next);
    for (let id of Object.values(neighbors(next))) {
      if (!chosen.has(id)) frontier.add(id);
    }
  }

  let cells = {};
  for (let id of chosen) {
    let doors = neighbors(id);
    for (let side of Object.keys(doors)) {
      if (!chosen.has(doors[side])) delete doors[side];
    }
    cells[id] = { room: null, doors: doors };
  }

  // Breadth-first search visits cells in order of distance through the doors.
  let seen = new Set([start]);
  let queue = [start];
  for (let i = 0; i < queue.length; i++) {
    for (let next of Object.values(cells[queue[i]].doors)) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  let boss = queue[queue.length - 1];
  let battle = [];
  rooms.forEach((room) => { if (String(room) !== "boss") battle.push(String(room)); });
  for (let id of chosen) {
    cells[id].room = id === boss ? "boss" : battle.splice(Math.floor(random() * battle.length), 1)[0];
  }
  return { cells: cells, start: start };
};

// Both the wait message and the transition use the doorway's actual width and height.
global.valleyDungeonAtDoor = (dimension, bounds, side, member) => {
  if (member.dimension !== dimension) return false;
  let [low, high] = bounds;
  let step = global.valleyDungeonRunRules.directions[side];
  let isX = Number(step.x) !== 0;
  let depth = Number(global.valleyDungeonRunRules.doorDepth);
  let normal = isX ? Number(step.x) : Number(step.z);
  let wall = isX ? low[0] : low[2];
  // The zone covers the doorway itself, so walking into an open door counts too.
  let near = normal > 0 ? wall - depth : wall;
  let along = isX ? member.x : member.z;
  let across = isX ? member.z : member.x;
  let crossAxis = isX ? 2 : 0;
  return along >= near && along < near + depth + 1 &&
    across >= low[crossAxis] && across < high[crossAxis] + 1 &&
    member.y >= low[1] - 1 && member.y < high[1] + 1;
};

global.valleyDungeonDoorMissing = (dimension, bounds, side, online) => {
  let gathered = 0;
  for (let member of online) {
    if (global.valleyDungeonAtDoor(dimension, bounds, side, member)) gathered++;
  }
  return gathered === 0 ? null : online.length - gathered;
};

global.valleyDungeonRevivesAfterFall = (remaining) => remaining > 0 ? remaining - 1 : null;

global.valleyDungeonExpiry = (started, emptySince, now) => {
  let rules = global.valleyDungeonRunRules;
  if (now - started >= Number(rules.runLimitMs)) return "timeout";
  if (emptySince !== null && now - emptySince > Number(rules.offlineLimitMs)) return "offline";
  return null;
};
