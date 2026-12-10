const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { createServer } = require("node:http");
const path = require("node:path");
const { once } = require("node:events");
const { test } = require("node:test");
const { setTimeout: delay } = require("node:timers/promises");

const root = path.resolve(__dirname, "../..");
const inventoryUrl = "http://127.0.0.1:14001";
const bookingUrl = "http://127.0.0.1:14002";

async function startService(t, file, env, port) {
  const child = spawn(process.execPath, [path.join(root, "src", file)], {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"]
  });

  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk.toString(); });
  child.stderr.on("data", (chunk) => { output += chunk.toString(); });

  const exited = new Promise((resolve) => {
    child.once("close", resolve);
  });

  t.after(async () => {
    child.kill();
    await exited;
  });

  const ready = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.once("exit", (code) => {
      reject(new Error(`${file} terminó con código ${code}.\n${output}`));
    });

    child.stdout.on("data", () => {
      if (output.includes(`listening on ${port}`)) resolve();
    });
  });

  let timer;
  try {
    await Promise.race([
      ready,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${file} no arrancó en 5 segundos.\n${output}`));
        }, 5000);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function startStack(t, { withInventory = true, dependencyUrl = inventoryUrl } = {}) {
  if (withInventory) {
    await startService(t, "inventory.js", { INVENTORY_PORT: "14001" }, 14001);
  }

  await startService(t, "booking.js", {
    BOOKING_PORT: "14002",
    INVENTORY_URL: dependencyUrl
  }, 14002);
}

function requestBooking(roomId, overrides = {}) {
  return fetch(`${bookingUrl}/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customerName: "Ana Pérez",
      roomId,
      nights: 2,
      ...overrides
    }),
    signal: AbortSignal.timeout(3000)
  });
}

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
  assert.equal(response.status, 200);
  return response.json();
}

async function expectError(response, status, code) {
  assert.equal(response.status, status);
  const { error } = await response.json();
  assert.equal(error.code, code);
}

test("INT-01 - Booking confirma la reserva y actualiza Inventory", async (t) => {
  await startStack(t);
  const url = `${inventoryUrl}/rooms/R101/availability`;
  assert.equal((await getJson(url)).available, true);

  const response = await requestBooking("R101");
  assert.equal(response.status, 201);

  const { data: booking } = await response.json();
  assert.equal(booking.roomId, "R101");
  assert.equal(booking.status, "CONFIRMED");
  assert.equal((await getJson(url)).available, false);
});

test("INT-02 - Booking rechaza una habitación no disponible", async (t) => {
  await startStack(t);
  await expectError(await requestBooking("R103"), 409, "ROOM_UNAVAILABLE");
});

test("INT-03 - Booking propaga el error de habitación inexistente", async (t) => {
  await startStack(t);
  await expectError(await requestBooking("R999"), 404, "ROOM_NOT_FOUND");
});

test("INT-04 - Booking rechaza datos inválidos sin llamar a Inventory", async (t) => {
  let calls = 0;
  const spy = createServer((_req, res) => {
    calls += 1;
    res.writeHead(500).end();
  });

  spy.listen(0, "127.0.0.1");
  await once(spy, "listening");
  t.after(() => new Promise((resolve) => spy.close(resolve)));

  await startStack(t, {
    withInventory: false,
    dependencyUrl: `http://127.0.0.1:${spy.address().port}`
  });

  await expectError(await requestBooking("R101", { nights: 0 }), 400, "VALIDATION_ERROR");
  assert.equal(calls, 0);
  assert.deepEqual((await getJson(`${bookingUrl}/bookings`)).data, []);
});

test("INT-05 - Booking responde 503 si Inventory está caído", async (t) => {
  await startStack(t, { withInventory: false });

  await expectError(await requestBooking("R101"), 503, "INVENTORY_SERVICE_UNAVAILABLE");
  assert.deepEqual((await getJson(`${bookingUrl}/bookings`)).data, []);
});

test("INT-06 - Dos intentos simultáneos generan una sola reserva", async (t) => {
  await startStack(t);

  const responses = await Promise.all([
    requestBooking("R101", { customerName: "Ana Pérez" }),
    requestBooking("R101", { customerName: "Luis Rojas" })
  ]);

  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);

  const confirmed = responses.find((response) => response.status === 201);
  const conflict = responses.find((response) => response.status === 409);

  const { data: booking } = await confirmed.json();
  assert.equal(booking.status, "CONFIRMED");
  await expectError(conflict, 409, "ROOM_UNAVAILABLE");

  const { data: bookings } = await getJson(`${bookingUrl}/bookings`);
  assert.equal(bookings.length, 1);
  assert.equal(bookings[0].id, booking.id);
  assert.equal(bookings[0].roomId, "R101");
  assert.equal((await getJson(`${inventoryUrl}/rooms/R101/availability`)).available, false);
});