# Reservas Solana PDA

Proyecto propio de `Solana Engineering Track: Advanced`. La aplicación gestiona reservas/citas de un negocio usando un programa Rust/Anchor en Devnet, cuentas relacionadas mediante PDAs, un cliente TypeScript coherente con el IDL y un frontend React con Solflare.

## Modelo de cuentas

```text
negocio <- ["negocio", nombre, owner]
cliente <- ["cliente", negocio, cliente_wallet]
reserva <- ["reserva", cliente, id_reserva_le]
```

- `Negocio`: owner, nombre, lista de clientes y contador monotónico de reservas.
- `Cliente`: wallet, nombre, lista de reservas y contador de visitas.
- `Reserva`: código, servicio, fecha, duración, precio y estado.

## Instrucciones

| Instrucción | Efecto |
| --- | --- |
| `crear_negocio` | Crea el `Negocio` y fija al firmante como owner. |
| `crear_cliente` | Registra una wallet cliente y agrega su PDA al negocio. |
| `crear_reserva` | Asigna el siguiente id, crea la `Reserva` y agrega su PDA al cliente. |
| `confirmar_reserva` | Cambia una reserva pendiente a confirmada. |
| `cambiar_horario` | Reprograma una reserva a una fecha futura. |
| `cancelar_reserva` | Cierra la reserva y retira su referencia del cliente. |

## Reglas del programa

- Solo el owner del negocio puede crear clientes, reservas, confirmar y reprogramar.
- Cancelar puede hacerlo el owner o la wallet del cliente, pero nunca un tercero.
- Toda reserva debe nacer con fecha futura y duración mayor que cero.
- El id de reserva debe ser exactamente `id_counter + 1`; el contador nunca retrocede.
- Solo se puede cancelar una reserva antes de su hora de inicio.
- Al cancelar se cierra la cuenta con `close = owner` y se elimina la referencia del cliente.

## Estructura

```text
src/lib.rs                         Programa Anchor para Solana Playground
client/client.ts                   Cliente de consola de Playground
app/src/idl.json                   IDL de referencia del programa
app/src/config/programa.json       Program ID y cluster
app/src/solana/codificacion.ts     Discriminadores y serialización Borsh
app/src/solana/pda.ts              Derivación de PDAs
app/src/solana/cliente.ts          Constructores de transacciones
app/src/solana/decodificadores.ts  Lectura de cuentas
app/src/App.tsx                    Interfaz React
docs/PRUEBAS-Y-EVIDENCIAS.md       Casos y evidencias de la entrega
```

## Puesta en marcha

1. Sube este repositorio a GitHub.
2. Importa la raíz del repo en Solana Playground: `https://beta.solpg.io/https://github.com/TU-USUARIO/Reservas-Solana-PDA`.
3. Conecta Playground a Devnet, compila y despliega. Copia el Program ID.
4. Reemplaza `declare_id!("11111111111111111111111111111111")` en `src/lib.rs` por tu Program ID y vuelve a desplegar.
5. Reemplaza `programId` en `app/src/config/programa.json` por el mismo Program ID.
6. Exporta el IDL desde Playground y verifica que coincida con `app/src/idl.json`.
7. Instala y ejecuta el frontend:

```bash
cd app
npm install
npm run dev
```

8. Conecta Solflare en Devnet y crea el negocio, un cliente y una reserva.

No es obligatorio contratar hosting: el frontend puede ejecutarse en local o Codespaces. El único despliegue necesario es el programa en Devnet, para obtener el Program ID y generar transacciones verificables.

## Verificación

```bash
cd app
npm run verificar
```

El comando ejecuta el chequeo de TypeScript y la compilación de Vite. Las pruebas reales del programa se documentan en `docs/PRUEBAS-Y-EVIDENCIAS.md` y deben ejecutarse en Devnet.

## Aporte propio

- Temática propia de reservas/citas, no copia del registro de ventas.
- Jerarquía de tres cuentas con `has_one`, seeds y contador monotónico.
- Baja condicionada por regla de negocio: no se puede cancelar una reserva iniciada.
- Doble autoridad permitida para cancelación: owner o wallet cliente.
- Cliente TypeScript armado desde el IDL, sin depender de un backend.
- Interfaz que lee cuentas y muestra relaciones entre negocio, clientes y reservas.

## Extensiones de talleres

La base anterior es la entrega funcional. Las extensiones previstas para los talleres son:

1. Agente de consulta en terminal para resumir negocio, clientes y reservas.
2. Cashback con Token-2022 al confirmar una reserva.
3. Reconocimiento NFT con Metaplex Core al alcanzar un número de reservas confirmadas.
4. cNFT con Bubblegum V2 para hitos acumulados.
5. Solana Action/Blink de reserva rápida.

Cada extensión debe conservar el mismo Program ID, IDL y cliente correspondiente a la versión entregada.
