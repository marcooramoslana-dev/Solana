# Pruebas y evidencias

Las evidencias deben corresponder al código, el Program ID de Devnet y el frontend que se entregan. Registra cada caso con datos iniciales, operación, resultado esperado, resultado observado y firma o error.

Explorador: https://explorer.solana.com/?cluster=devnet

## Casos funcionales

| Caso | Datos iniciales | Operación | Resultado esperado |
| --- | --- | --- | --- |
| Crear negocio | Wallet conectada sin negocio previo | `crear_negocio` con nombre `Clinica Solana` | Cuenta `Negocio` con owner, nombre, `clientes = []` e `id_counter = 0`. |
| Crear cliente | Negocio existente | `crear_cliente` con wallet cliente y nombre | PDA `cliente` creada y agregada a `negocio.clientes`. |
| Crear reserva | Cliente existente | `crear_reserva` con fecha futura, duración y precio | PDA `reserva` creada, id asignado, `cliente.reservas` actualizado y contador avanzado. |
| Confirmar reserva | Reserva pendiente | `confirmar_reserva` | `estado = 1`. |
| Reprogramar | Reserva futura | `cambiar_horario` con nueva fecha futura | `fecha` actualizada. |
| Cancelar por owner | Reserva futura | `cancelar_reserva` firmada por owner | Cuenta cerrada, rent al owner y referencia removida. |
| Cancelar por cliente | Reserva futura de otra wallet | `cancelar_reserva` firmada por la wallet cliente | Misma baja condicionada, sin permiso de owner. |
| Aporte propio | Reserva confirmada/cancelada | Recorrer negocio, clientes y reservas desde la app | Las relaciones se leen correctamente y el contador no retrocede. |

## Casos de rechazo

| Caso | Cómo provocarlo | Error esperado | Comprobación adicional |
| --- | --- | --- | --- |
| Wallet no owner crea cliente o reserva | Conectar otra wallet y usar el mismo nombre de negocio | `NoOwner` | El negocio original conserva sus datos. |
| Cliente ajeno | Enviar otra `cliente_wallet` con el mismo negocio | `ConstraintSeeds` o `AccountNotInitialized` | La reserva no se crea. |
| Id incorrecto | Llamar `crear_reserva` con id diferente a `id_counter + 1` | `IdInvalido` | El contador no cambia. |
| Duración cero | Llamar `crear_reserva` con duración `0` | `DuracionInvalida` | No se crea la reserva. |
| Fecha pasada | Llamar `crear_reserva` o `cambiar_horario` con fecha pasada | `HorarioInvalido` | La fecha de la reserva permanece igual. |
| Confirmar dos veces | Repetir `confirmar_reserva` | `EstadoInvalido` | El estado sigue confirmado. |
| Cancelar reserva iniciada | Crear una reserva con fecha muy cercana, esperar y cancelar | `ReservaIniciada` | La cuenta y la referencia se conservan. |
| Cancelar por tercero | Conectar una wallet distinta a owner y cliente | `NoAutorizado` | La reserva sigue activa. |

## Registro de cada caso

```text
Caso:
Datos iniciales:
Operación:
Resultado esperado:
Resultado observado:
Firma o error:
Enlace en Solana Explorer:
```

Los rechazos durante simulación previa pueden no generar una transacción consultable. En ese caso conserva el mensaje de error y verifica que el estado del negocio no cambió.

## Antes de entregar

- `npm run verificar` pasa sin errores.
- El Program ID coincide en Playground, `src/lib.rs` y `app/src/config/programa.json`.
- El IDL exportado coincide con `app/src/idl.json`.
- La demo funciona en local o Codespaces conectada a Devnet.
- No se exponen claves privadas ni frases de recuperación.
