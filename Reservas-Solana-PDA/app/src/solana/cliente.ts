import { Buffer } from "buffer";
import {
  AccountMeta,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction
} from "@solana/web3.js";
import {
  concatBytes,
  encodeI64,
  encodePublicKey,
  encodeString,
  encodeU16,
  encodeU32,
  instructionDiscriminator
} from "./codificacion";
import { derivarCadenas, pdaCliente, pdaNegocio, PROGRAM_ID } from "./pda";

function cuenta(
  pubkey: PublicKey,
  isSigner = false,
  isWritable = false
): AccountMeta {
  return { pubkey, isSigner, isWritable };
}

function instruccion(
  nombre: string,
  cuentas: AccountMeta[],
  ...argumentos: Uint8Array[]
): TransactionInstruction {
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: cuentas,
    data: Buffer.from(concatBytes(instructionDiscriminator(nombre), ...argumentos))
  });
}

function transaccion(
  feePayer: PublicKey,
  instruction: TransactionInstruction
): Transaction {
  const resultado = new Transaction();
  resultado.feePayer = feePayer;
  resultado.add(instruction);
  return resultado;
}

export function txCrearNegocio(owner: PublicKey, nombre: string): Transaction {
  const [negocio] = pdaNegocio(nombre, owner);
  return transaccion(
    owner,
    instruccion(
      "crearNegocio",
      [
        cuenta(owner, true, true),
        cuenta(negocio, false, true),
        cuenta(SystemProgram.programId)
      ],
      encodeString(nombre)
    )
  );
}

export function txCrearCliente(
  owner: PublicKey,
  nombreNegocio: string,
  clienteWallet: PublicKey,
  nombreCliente: string
): Transaction {
  const [negocio] = pdaNegocio(nombreNegocio, owner);
  const [cliente] = pdaCliente(negocio, clienteWallet);

  return transaccion(
    owner,
    instruccion(
      "crearCliente",
      [
        cuenta(owner, true, true),
        cuenta(negocio, false, true),
        cuenta(cliente, false, true),
        cuenta(SystemProgram.programId)
      ],
      encodePublicKey(clienteWallet),
      encodeString(nombreCliente)
    )
  );
}

export function txCrearReserva(
  owner: PublicKey,
  nombreNegocio: string,
  clienteWallet: PublicKey,
  idReserva: number,
  codigo: string,
  servicio: string,
  fecha: number,
  duracionMinutos: number,
  precio: number
): Transaction {
  const { negocio, cliente, reserva } = derivarCadenas(
    nombreNegocio,
    owner,
    clienteWallet,
    idReserva
  );

  return transaccion(
    owner,
    instruccion(
      "crearReserva",
      [
        cuenta(owner, true, true),
        cuenta(negocio, false, true),
        cuenta(cliente, false, true),
        cuenta(reserva, false, true),
        cuenta(SystemProgram.programId)
      ],
      encodeU16(idReserva),
      encodePublicKey(clienteWallet),
      encodeString(codigo),
      encodeString(servicio),
      encodeI64(fecha),
      encodeU16(duracionMinutos),
      encodeU32(precio)
    )
  );
}

export function txConfirmarReserva(
  owner: PublicKey,
  nombreNegocio: string,
  clienteWallet: PublicKey,
  idReserva: number
): Transaction {
  const { negocio, cliente, reserva } = derivarCadenas(
    nombreNegocio,
    owner,
    clienteWallet,
    idReserva
  );

  return transaccion(
    owner,
    instruccion(
      "confirmarReserva",
      [
        cuenta(owner, true),
        cuenta(negocio),
        cuenta(cliente),
        cuenta(reserva, false, true)
      ],
      encodeU16(idReserva),
      encodePublicKey(clienteWallet)
    )
  );
}

export function txCambiarHorario(
  owner: PublicKey,
  nombreNegocio: string,
  clienteWallet: PublicKey,
  idReserva: number,
  nuevaFecha: number
): Transaction {
  const { negocio, cliente, reserva } = derivarCadenas(
    nombreNegocio,
    owner,
    clienteWallet,
    idReserva
  );

  return transaccion(
    owner,
    instruccion(
      "cambiarHorario",
      [
        cuenta(owner, true),
        cuenta(negocio),
        cuenta(cliente),
        cuenta(reserva, false, true)
      ],
      encodeU16(idReserva),
      encodePublicKey(clienteWallet),
      encodeI64(nuevaFecha)
    )
  );
}

export function txCancelarReserva(
  usuario: PublicKey,
  owner: PublicKey,
  nombreNegocio: string,
  clienteWallet: PublicKey,
  idReserva: number
): Transaction {
  const { negocio, cliente, reserva } = derivarCadenas(
    nombreNegocio,
    owner,
    clienteWallet,
    idReserva
  );

  return transaccion(
    usuario,
    instruccion(
      "cancelarReserva",
      [
        cuenta(usuario, true),
        cuenta(owner, false, true),
        cuenta(negocio),
        cuenta(cliente, false, true),
        cuenta(reserva, false, true)
      ],
      encodeU16(idReserva),
      encodePublicKey(clienteWallet)
    )
  );
}
