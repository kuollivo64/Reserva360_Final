const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const { test } = require("node:test");
const { setTimeout: delay } = require("node:timers/promises");
const { Verifier } = require("@pact-foundation/pact");

const root = path.resolve(__dirname, "../..");
const providerUrl = "http://127.0.0.1:14101";

test("InventoryAPI cumple el contrato de BookingAPI", async (t) => {
  const inventory = spawn(
    process.execPath,
    [path.join(root, "src", "inventory.js")],
    {
      env: { ...process.env, INVENTORY_PORT: "14101" },
      stdio: ["ignore", "inherit", "inherit"]
    }
  );

  const closed = once(inventory, "close");

  t.after(async () => {
    inventory.kill();
    await closed;
  });

  const deadline = Date.now() + 5000;
  let healthy = false;

  while (Date.now() < deadline && inventory.exitCode === null) {
    try {
      const response = await fetch(`${providerUrl}/health`, {
        signal: AbortSignal.timeout(500)
      });
      await response.text();

      if (response.ok) {
        healthy = true;
        break;
      }
    } catch {
      // Inventory todavía está arrancando.
    }

    await delay(100);
  }

  if (!healthy) {
    throw new Error("Inventory API no arrancó en el puerto 14101");
  }

  await new Verifier({
    provider: "InventoryAPI",
    providerBaseUrl: providerUrl,
    pactUrls: [path.join(root, "pacts", "BookingAPI-InventoryAPI.json")],
    stateHandlers: {
      "R101 está disponible": async () => {
        const response = await fetch(`${providerUrl}/rooms/R101/availability`);
        const availability = await response.json();

        if (!response.ok || availability.available !== true) {
          throw new Error("R101 debe estar disponible antes de verificar el contrato");
        }
      }
    }
  }).verifyProvider();
});