# Informe de rendimiento de Reserva360

## Configuración

Pruebas locales mediante el Gateway. Cada iteración consulta la disponibilidad de una habitación de prueba y, si está disponible, solicita la reserva. El inventario contiene 25.000 habitaciones de prueba únicas y se restablece entre escenarios. Cada iteración incluye una pausa de un segundo. Las duraciones de la tabla son las programadas.

| Escenario | VUs máx. | Duración | Iteraciones | Solicitudes | Solicitudes/s | p95 consulta | p95 reserva | HTTP fallidos | Checks |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Smoke | 1 | 1 min | 60 | 120 | 1,98 | 2,88 ms | 5,15 ms | 0 % | 100 % |
| Load | 20 | 5 min | 4.819 | 9.638 | 32,07 | 2,37 ms | 3,34 ms | 0 % | 100 % |
| Stress | 40 | 8 min | 10.326 | 20.652 | 42,99 | 2,31 ms | 3,24 ms | 0 % | 100 % |
| Spike, reintento | 40 | 3 min | 2.494 | 4.988 | 27,56 | 2,39 ms | 3,54 ms | 0 % | 100 % |

Los cuatro resultados cumplen los umbrales definidos: errores HTTP < 1 %, p95 de consulta < 800 ms, p95 de reserva < 1.500 ms y checks > 99 %. Se obtuvieron dos solicitudes por iteración en cada ejecución válida.

## Interpretación

Stress sostuvo el mayor throughput promedio, con 42,99 solicitudes por segundo. Los resultados agregados cumplieron los límites hasta 40 VUs. La prueba no identificó el punto de saturación. El promedio de Spike incluye las rampas y períodos de baja carga, por lo que para analizar la recuperación conviene comparar sus métricas por etapa.

El p95 de reserva fue superior al de disponibilidad en los cuatro perfiles. Booking realiza una consulta y una actualización a Inventory antes de confirmar, lo que puede explicar parte de la diferencia. El entorno local y el almacenamiento en memoria son hipótesis compatibles con los tiempos bajos. Para localizar cuellos de botella se recomienda correlacionar el p95 por flujo y etapa con CPU y memoria, y repetir sobre un entorno representativo si se incorpora persistencia.

En el primer Spike, los 2.501 checks de disponibilidad fallaron, aunque k6 reportó cero errores HTTP. No hubo solicitudes de reserva, por lo que el p95 de reserva mostrado como cero no representa una medición. El resultado es compatible con inventario ya consumido. El reintento con inventario limpio obtuvo 100 % de checks y generó solicitudes en ambos flujos.

## Evidencias

Archivos locales de referencia: `smoke.txt`, `load.txt`, `stress.txt`, `spike-reintento.txt` y el reporte del primer Spike. La tabla reproduce los valores compartidos por consola.
