import { PublicKey } from "@solana/web3.js";
import { Lector, accountDiscriminator, equalBytes } from "./codificacion";

export type NegocioCuenta = {
  owner: PublicKey;
  nombre: string;
  clientes: PublicKey[];
  idCounter: number;
};

export type ClienteCuenta = {
  negocio: PublicKey;
  wallet: PublicKey;
  nombre: string;
  reservas: PublicKey[];
  visitas: number;
};

export type ReservaCuenta = {
  cliente: PublicKey;
  idReserva: number;
  codigo: string;
  servicio: string;
  fecha: number;
  duracionMinutos: number;
  precio: number;
  estado: number;
};

function verificarDiscriminador(datos: Uint8Array, nombre: string): Lector {
  const lector = new Lector(datos);
  const esperado = accountDiscriminator(nombre);
  if (!equalBytes(lector.bytes(8), esperado)) {
    throw new Error(`La cuenta no corresponde a ${nombre}`);
  }
  return lector;
}

export function decodificarNegocio(datos: Uint8Array): NegocioCuenta {
  const lector = verificarDiscriminador(datos, "Negocio");
  return {
    owner: lector.publicKey(),
    nombre: lector.string(),
    clientes: lector.vectorPublicKeys(),
    idCounter: lector.u16()
  };
}

export function decodificarCliente(datos: Uint8Array): ClienteCuenta {
  const lector = verificarDiscriminador(datos, "Cliente");
  return {
    negocio: lector.publicKey(),
    wallet: lector.publicKey(),
    nombre: lector.string(),
    reservas: lector.vectorPublicKeys(),
    visitas: lector.u16()
  };
}

export function decodificarReserva(datos: Uint8Array): ReservaCuenta {
  const lector = verificarDiscriminador(datos, "Reserva");
  return {
    cliente: lector.publicKey(),
    idReserva: lector.u16(),
    codigo: lector.string(),
    servicio: lector.string(),
    fecha: lector.i64(),
    duracionMinutos: lector.u16(),
    precio: lector.u32(),
    estado: lector.u8()
  };
}
