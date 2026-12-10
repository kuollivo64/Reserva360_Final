# Reserva360 · Proyecto final de QA Automation

Reserva360 permite consultar habitaciones y registrar reservas. El Gateway y la interfaz usan el puerto 3000, Inventory el 4001 y Booking el 4002. Booking comprueba y actualiza Inventory antes de confirmar una reserva.

## Instalación y arranque

Requisitos: Node.js 24, npm y k6 instalado por separado para las pruebas de rendimiento.

```powershell
npm ci
npx playwright install chromium
npm start
```

Abre http://localhost:3000. Detén el servidor con Ctrl+C para volver al inventario inicial o para ejecutar Playwright, que arranca su propia instancia.

## Pruebas

```powershell
npm run test:integration
npm run test:contract
npm run test:ui
npx playwright show-report
```

| Suite | Cobertura |
|---|---|
| Integración | 6 casos, incluido el intento concurrente sobre R101 |
| Contrato | 5 interacciones Booking–Inventory, verificadas contra Inventory real |
| UI | 5 flujos en Chromium |

## Rendimiento

En una terminal, inicia la aplicación con inventario de prueba:

```powershell
$env:K6_TEST_INVENTORY = 'true'
npm start
```

En otra terminal ejecuta un perfil por vez. Reinicia la aplicación antes de cada comando para restablecer las habitaciones.

```powershell
k6 run -e PROFILE=smoke .\performance\reserva360-final.js
k6 run -e PROFILE=load .\performance\reserva360-final.js
k6 run -e PROFILE=stress .\performance\reserva360-final.js
k6 run -e PROFILE=spike .\performance\reserva360-final.js
```

Al terminar, detén el servicio y ejecuta `Remove-Item Env:K6_TEST_INVENTORY` en su terminal para volver a usar el inventario normal.

## CI y documentación

`.github/workflows/quality.yml` se ejecuta en pull requests hacia `main`, en pushes a `main` y manualmente. Valida el código, ejecuta integración, contratos, UI y Smoke, publica evidencias por job y consolida el estado en **Quality Gate final**.

- [Test Strategy](docs/Test-Strategy-Reserva360.md)
- [Informe de rendimiento](docs/Informe-k6-Reserva360.md)
