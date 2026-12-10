const { test, expect } = require("@playwright/test");

function roomCard(page, name) {
  return page.getByRole("article").filter({
    has: page.getByRole("heading", { name, exact: true })
  });
}

async function submitBooking(page, { name, roomId, nights }) {
  await page.getByLabel("Nombre del huésped").fill(name);
  await page.locator("#roomId").selectOption(roomId);
  await page.getByLabel("Noches").fill(String(nights));
  await page.getByRole("button", { name: "Confirmar reserva" }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByText("Servicios operativos", { exact: true })
  ).toBeVisible();
});

test("UI-01 - La pantalla muestra las habitaciones disponibles", async ({ page }) => {
  await expect(
    page.getByRole("heading", { name: "Habitaciones disponibles" })
  ).toBeVisible();

  await expect(
    roomCard(page, "Suite Andina").getByText("Disponible", { exact: true })
  ).toBeVisible();

  await expect(
    roomCard(page, "Habitación Ejecutiva").getByText("Disponible", { exact: true })
  ).toBeVisible();
});

test("UI-02 - Una habitación ocupada no se puede seleccionar", async ({ page }) => {
  await expect(
    roomCard(page, "Habitación Familiar").getByText("No disponible", { exact: true })
  ).toBeVisible();

  const roomSelect = page.locator("#roomId");

  await expect(roomSelect).toBeVisible();
  await expect(roomSelect.locator('option[value="R101"]')).toHaveCount(1);
  await expect(roomSelect.locator('option[value="R103"]')).toHaveCount(0);
});

test("UI-03 - Una reserva válida muestra la confirmación", async ({ page }) => {
  await submitBooking(page, {
    name: "Ana Pérez",
    roomId: "R101",
    nights: 2
  });

  await expect(page.getByRole("status")).toHaveText(
    /Reserva B\d+ confirmada correctamente\./
  );
});

test("UI-04 - El navegador valida el nombre obligatorio", async ({ page }) => {
  await page.locator("#roomId").selectOption("R102");
  await page.getByRole("button", { name: "Confirmar reserva" }).click();

  const guestName = page.getByLabel("Nombre del huésped");
  await expect(guestName).toBeFocused();
  await expect(guestName).toHaveValue("");

  const validation = await guestName.evaluate((input) => ({
    valueMissing: input.validity.valueMissing,
    message: input.validationMessage
  }));

  expect(validation.valueMissing).toBe(true);
  expect(validation.message).not.toBe("");
  await expect(page.getByRole("status")).toBeEmpty();
});

test("UI-05 - La reserva aparece en el listado y actualiza la disponibilidad", async ({ page }) => {
  await submitBooking(page, {
    name: "Luis Rojas",
    roomId: "R102",
    nights: 3
  });

  await expect(page.getByRole("status")).toHaveText(
    /Reserva B\d+ confirmada correctamente\./
  );

  await expect(
    roomCard(page, "Habitación Ejecutiva").getByText("No disponible", { exact: true })
  ).toBeVisible();

  const roomSelect = page.locator("#roomId");
  await expect(roomSelect).toBeVisible();
  await expect(roomSelect.locator('option[value="R102"]')).toHaveCount(0);

  await expect(
    page.getByText(/Luis Rojas · R102 · 3 noches · CONFIRMED/)
  ).toBeVisible();
});