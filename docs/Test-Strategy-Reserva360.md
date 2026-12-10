# Test Strategy de Reserva360

## Objetivo y alcance

Verificar que una habitación disponible pueda reservarse, que el inventario cambie al confirmar la reserva y que dos solicitudes simultáneas para la misma habitación produzcan una sola confirmación. Frontend y Gateway escuchan en 3000, Inventory API en 4001 y Booking API en 4002. Booking consulta y actualiza Inventory antes de registrar la reserva.

El alcance comprende el flujo web, la colaboración Booking–Inventory, las interfaces REST y el rendimiento local. Quedan fuera pagos, persistencia real, capacidad productiva y despliegue. El estado del laboratorio vive en memoria.

## Riesgos y trazabilidad

| ID | Riesgo | Probabilidad | Impacto | Prioridad | Mitigación y evidencia |
|---|---|---|---|---|---|
| R1 | Confirmación duplicada de una habitación | Media | Alto | Alta | INT-06 exige un 201, un 409 y una única reserva |
| R2 | Caída de Inventory durante una reserva | Media | Alto | Alta | INT-05 exige 503 y listado vacío |
| R3 | Cambio incompatible en el contrato de Inventory | Media | Alto | Alta | Pact verifica método, ruta, estado HTTP y cuerpo de cinco interacciones |
| R4 | La UI permite seleccionar una habitación ocupada o muestra disponibilidad obsoleta | Media | Alto | Alta | UI-02 y UI-05 verifican selector, estado y listado |
| R5 | Entradas inválidas provocan llamadas innecesarias o reservas incorrectas | Media | Medio | Media | INT-04 verifica 400 y cero llamadas; UI-04 verifica la validación visible del formulario |
| R6 | Latencia o errores bajo carga | Media | Alto | Alta | k6 separa consulta y reserva, y Smoke aplica umbrales en CI |
| R7 | Datos consumidos por una ejecución alteran la siguiente | Alta | Medio | Alta | Procesos nuevos en integración y reinicio de inventario antes de cada escenario k6 |

Las probabilidades son estimaciones cualitativas para priorizar pruebas, sin datos históricos de incidencias.

## Niveles y herramientas

- **Integración.** Node.js, `node:test` y `fetch` permiten probar por HTTP la colaboración real. Los seis casos cubren éxito, conflicto, inexistencia, entrada inválida, caída de Inventory y concurrencia. Se usa un espía para demostrar que una entrada inválida genera cero llamadas.
- **Contrato.** Pact registra cinco interacciones de Booking como consumidor y verifica Inventory real como proveedor. Cubre disponibilidad exitosa, disponibilidad inexistente, conflicto, retención exitosa y reserva de habitación inexistente.
- **UI.** Playwright con Chromium automatiza cinco flujos desde el navegador. Verifica carga de catálogo, exclusión de habitaciones ocupadas, confirmación, validación nativa y actualización del listado e inventario. Usa aserciones que esperan el estado de la interfaz.
- **Rendimiento.** k6 mide disponibilidad y reserva por separado en Smoke, Load, Stress y Spike. Permite comparar p95, throughput, errores y checks por escenario.
- **CI.** GitHub Actions valida la sintaxis y ejecuta las cuatro suites en jobs aislados. Cada job publica sus evidencias y el Quality Gate consolida el resultado.

## Ambientes y datos

Desarrollo local con Node.js 24 y Chromium. CI en Ubuntu con Node.js 24, instalación mediante `npm ci` y una instancia de prueba por job que la necesita. R101 y R102 empiezan disponibles y R103 ocupada. Integración inicia procesos nuevos por caso. Pact inicia un proveedor limpio y usa R102 para la única interacción que modifica el inventario. Playwright corre con un trabajador y usa habitaciones distintas para las dos pruebas que reservan. k6 usa 25.000 habitaciones adicionales habilitadas por variable de entorno, una habitación distinta por iteración y un reinicio del servicio entre escenarios.

## Criterios de control

| Criterio | Condición |
|---|---|
| Entrada | Dependencias instalables con el archivo de bloqueo, servicios disponibles y datos iniciales conocidos |
| Salida | 6 casos de integración, 5 interacciones Pact y 5 flujos UI aprobados, cuatro escenarios de rendimiento ejecutados y resultados documentados |
| Suspensión | Servicios inaccesibles, datos contaminados, falta de muestras en un flujo o un criterio obligatorio incumplido |
| Reanudación | Restaurar ambiente y datos, revisar los logs y repetir el escenario afectado conservando ambos resultados |
| Quality Gate | Validación y suites obligatorias exitosas. Smoke exige errores HTTP < 1 %, p95 de disponibilidad < 800 ms, p95 de reserva < 1.500 ms y checks > 99 % |

## Evidencia y demostración técnica

Ejecución exitosa de CI observada en el commit `341281b`, con cinco jobs aprobados, cinco artefactos y Quality Gate en verde. Está pendiente incorporar la evidencia del PR con el Quality Gate fallido.

1. Mostrar desde la UI una reserva válida y el cambio de disponibilidad.
2. Explicar INT-06 y mostrar su evidencia. Dos solicitudes simultáneas producen un 201, un 409 y una única reserva registrada.
3. Mostrar las cinco interacciones de Pact y el resumen de Playwright.
4. Presentar los cuatro resultados de k6 y explicar por qué un inventario limpio importa en Spike.
5. Mostrar la ejecución verde y, cuando esté generada, la roja con el reporte de Smoke y el Quality Gate bloqueado.
