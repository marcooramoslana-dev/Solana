import { PublicKey } from "@solana/web3.js";

const nombreNegocio = "Clinica Solana";
const owner = pg.wallet.publicKey;

console.log("Wallet:", owner.toString());
console.log("Balance:", (await pg.connection.getBalance(owner)) / web3.LAMPORTS_PER_SOL, "SOL");

function u16ToBytes(valor: number): Buffer {
  const buffer = Buffer.alloc(2);
  buffer.writeUInt16LE(valor, 0);
  return buffer;
}

function pdaNegocio(nombre: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("negocio"), Buffer.from(nombre), owner.toBuffer()],
    pg.PROGRAM_ID
  );
}

function pdaCliente(negocio: PublicKey, clienteWallet: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("cliente"), negocio.toBuffer(), clienteWallet.toBuffer()],
    pg.PROGRAM_ID
  );
}

function pdaReserva(cliente: PublicKey, idReserva: number): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("reserva"), cliente.toBuffer(), u16ToBytes(idReserva)],
    pg.PROGRAM_ID
  );
}

async function siguienteId(nombre: string): Promise<number> {
  const [negocio] = pdaNegocio(nombre);
  const cuenta = await pg.program.account.negocio.fetch(negocio);
  return cuenta.idCounter + 1;
}

async function crearNegocio(nombre: string): Promise<void> {
  const [negocio] = pdaNegocio(nombre);
  const firma = await pg.program.methods
    .crearNegocio(nombre)
    .accounts({ owner, negocio })
    .rpc();
  console.log("crearNegocio:", firma);
}

async function crearCliente(nombre: string, clienteWallet: PublicKey, nombreCliente: string): Promise<void> {
  const [negocio] = pdaNegocio(nombre);
  const [cliente] = pdaCliente(negocio, clienteWallet);
  const firma = await pg.program.methods
    .crearCliente(clienteWallet, nombreCliente)
    .accounts({ owner, negocio, cliente })
    .rpc();
  console.log("crearCliente:", firma);
}

async function crearReserva(
  nombre: string,
  clienteWallet: PublicKey,
  codigo: string,
  servicio: string,
  fecha: number,
  duracionMinutos: number,
  precio: number
): Promise<void> {
  const idReserva = await siguienteId(nombre);
  const [negocio] = pdaNegocio(nombre);
  const [cliente] = pdaCliente(negocio, clienteWallet);
  const [reserva] = pdaReserva(cliente, idReserva);

  const firma = await pg.program.methods
    .crearReserva(idReserva, clienteWallet, codigo, servicio, fecha, duracionMinutos, precio)
    .accounts({ owner, negocio, cliente, reserva })
    .rpc();

  console.log("crearReserva:", firma, "id:", idReserva);
}

async function confirmarReserva(nombre: string, clienteWallet: PublicKey, idReserva: number): Promise<void> {
  const [negocio] = pdaNegocio(nombre);
  const [cliente] = pdaCliente(negocio, clienteWallet);
  const [reserva] = pdaReserva(cliente, idReserva);

  const firma = await pg.program.methods
    .confirmarReserva(idReserva, clienteWallet)
    .accounts({ owner, negocio, cliente, reserva })
    .rpc();

  console.log("confirmarReserva:", firma);
}

async function cambiarHorario(
  nombre: string,
  clienteWallet: PublicKey,
  idReserva: number,
  nuevaFecha: number
): Promise<void> {
  const [negocio] = pdaNegocio(nombre);
  const [cliente] = pdaCliente(negocio, clienteWallet);
  const [reserva] = pdaReserva(cliente, idReserva);

  const firma = await pg.program.methods
    .cambiarHorario(idReserva, clienteWallet, nuevaFecha)
    .accounts({ owner, negocio, cliente, reserva })
    .rpc();

  console.log("cambiarHorario:", firma);
}

async function cancelarReserva(nombre: string, clienteWallet: PublicKey, idReserva: number): Promise<void> {
  const [negocio] = pdaNegocio(nombre);
  const [cliente] = pdaCliente(negocio, clienteWallet);
  const [reserva] = pdaReserva(cliente, idReserva);

  const firma = await pg.program.methods
    .cancelarReserva(idReserva, clienteWallet)
    .accounts({ usuario: owner, owner, negocio, cliente, reserva })
    .rpc();

  console.log("cancelarReserva:", firma);
}

async function verNegocio(nombre: string): Promise<void> {
  const [negocioKey] = pdaNegocio(nombre);
  const negocio = await pg.program.account.negocio.fetch(negocioKey);

  console.log("Negocio:", negocio.nombre);
  console.log("Ultimo id:", negocio.idCounter);
  console.log("Clientes:", negocio.clientes.length);

  for (const clienteKey of negocio.clientes) {
    const cliente = await pg.program.account.cliente.fetch(clienteKey);
    console.log("Cliente:", cliente.nombre, cliente.wallet.toBase58(), "reservas:", cliente.reservas.length);

    for (const reservaKey of cliente.reservas) {
      const reserva = await pg.program.account.reserva.fetch(reservaKey);
      console.log("Reserva #", reserva.idReserva, reserva.codigo, reserva.servicio, reserva.estado);
    }
  }
}

const demo = false;

if (demo) {
  const clienteWallet = owner;
  const fecha = Math.floor(Date.now() / 1000) + 3600;
  await crearNegocio(nombreNegocio);
  await crearCliente(nombreNegocio, clienteWallet, "Cliente Demo");
  await crearReserva(nombreNegocio, clienteWallet, "RES-1", "Consulta general", fecha, 30, 250);
  await confirmarReserva(nombreNegocio, clienteWallet, 1);
  await verNegocio(nombreNegocio);
}
