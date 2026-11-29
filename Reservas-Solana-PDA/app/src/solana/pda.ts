import { Buffer } from "buffer";
import { PublicKey } from "@solana/web3.js";
import configuracion from "../config/programa.json";

export const PROGRAM_ID = new PublicKey(configuracion.programId);
export const CLUSTER = configuracion.cluster;

export function u16Bytes(valor: number): Uint8Array {
  const bytes = new Uint8Array(2);
  new DataView(bytes.buffer).setUint16(0, valor, true);
  return bytes;
}

export function pdaNegocio(
  nombre: string,
  owner: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("negocio"), Buffer.from(nombre), owner.toBuffer()],
    PROGRAM_ID
  );
}

export function pdaCliente(
  negocio: PublicKey,
  clienteWallet: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("cliente"), negocio.toBuffer(), clienteWallet.toBuffer()],
    PROGRAM_ID
  );
}

export function pdaReserva(
  cliente: PublicKey,
  idReserva: number
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("reserva"), cliente.toBuffer(), u16Bytes(idReserva)],
    PROGRAM_ID
  );
}

export function derivarCadenas(
  nombre: string,
  owner: PublicKey,
  clienteWallet: PublicKey,
  idReserva: number
) {
  const [negocio] = pdaNegocio(nombre, owner);
  const [cliente] = pdaCliente(negocio, clienteWallet);
  const [reserva] = pdaReserva(cliente, idReserva);
  return { negocio, cliente, reserva };
}
