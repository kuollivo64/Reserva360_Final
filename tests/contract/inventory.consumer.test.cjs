const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");
const { PactV3, MatchersV3 } = require("@pact-foundation/pact");

const { boolean, timestamp } = MatchersV3;

test("BookingAPI define cinco interacciones con InventoryAPI", async () => {
  const pact = new PactV3({
    consumer: "BookingAPI",
    provider: "InventoryAPI",
    dir: path.resolve(__dirname, "../../pacts")
  });

  const roomNotFound = {
    error: {
      code: "ROOM_NOT_FOUND",
      message: "Habitación no encontrada"
    }
  };

  const roomUnavailable = {
    error: {
      code: "ROOM_UNAVAILABLE",
      message: "La habitación no está disponible"
    }
  };

  const heldRoom = {
    roomId: "R102",
    reserved: true,
    status: "HELD"
  };

  pact
    .given("R101 está disponible")
    .uponReceiving("una consulta de disponibilidad para R101")
    .withRequest({
      method: "GET",
      path: "/rooms/R101/availability"
    })
    .willRespondWith({
      status: 200,
      body: {
        roomId: "R101",
        available: boolean(true),
        checkedAt: timestamp(
          "yyyy-MM-dd'T'HH:mm:ss.SSSX",
          "2026-12-10T12:00:00.000Z"
        )
      }
    });

  pact
    .uponReceiving("PACT-02 - consultar disponibilidad de una habitación inexistente")
    .withRequest({
      method: "GET",
      path: "/rooms/R999/availability"
    })
    .willRespondWith({
      status: 404,
      body: roomNotFound
    });

  pact
    .uponReceiving("PACT-03 - reservar una habitación que ya está ocupada")
    .withRequest({
      method: "POST",
      path: "/rooms/R103/reserve"
    })
    .willRespondWith({
      status: 409,
      body: roomUnavailable
    });

  pact
    .uponReceiving("PACT-04 - reservar una habitación disponible en Inventory")
    .withRequest({
      method: "POST",
      path: "/rooms/R102/reserve"
    })
    .willRespondWith({
      status: 200,
      body: heldRoom
    });

  pact
    .uponReceiving("PACT-05 - reservar una habitación inexistente")
    .withRequest({
      method: "POST",
      path: "/rooms/R999/reserve"
    })
    .willRespondWith({
      status: 404,
      body: roomNotFound
    });

  await pact.executeTest(async ({ url }) => {
    // PACT-01: disponibilidad de una habitación existente.
    const availableRoom = await fetch(`${url}/rooms/R101/availability`);
    assert.equal(availableRoom.status, 200);

    const availability = await availableRoom.json();
    assert.equal(availability.roomId, "R101");
    assert.equal(availability.available, true);
    assert.ok(Number.isFinite(Date.parse(availability.checkedAt)));

    // PACT-02: disponibilidad de una habitación inexistente.
    const missingAvailability = await fetch(`${url}/rooms/R999/availability`);
    assert.equal(missingAvailability.status, 404);
    assert.deepEqual(await missingAvailability.json(), roomNotFound);

    // PACT-03: conflicto al reservar una habitación ocupada.
    const unavailableRoom = await fetch(`${url}/rooms/R103/reserve`, {
      method: "POST"
    });
    assert.equal(unavailableRoom.status, 409);
    assert.deepEqual(await unavailableRoom.json(), roomUnavailable);

    // PACT-04: Inventory acepta y retiene una habitación disponible.
    const reservedRoom = await fetch(`${url}/rooms/R102/reserve`, {
      method: "POST"
    });
    assert.equal(reservedRoom.status, 200);
    assert.deepEqual(await reservedRoom.json(), heldRoom);

    // PACT-05: intento de reservar una habitación inexistente.
    const missingRoom = await fetch(`${url}/rooms/R999/reserve`, {
      method: "POST"
    });
    assert.equal(missingRoom.status, 404);
    assert.deepEqual(await missingRoom.json(), roomNotFound);
  });
});