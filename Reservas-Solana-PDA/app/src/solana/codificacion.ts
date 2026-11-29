import { sha256 } from "@noble/hashes/sha256";
import { PublicKey } from "@solana/web3.js";
import IDL from "../idl.json";

const idl = IDL as unknown as {
  instructions: { name: string }[];
  accounts: { name: string }[];
};

const nombresInstrucciones = new Set(idl.instructions.map((instruccion) => instruccion.name));
const nombresCuentas = new Set(idl.accounts.map((cuenta) => cuenta.name));
const codificadorTexto = new TextEncoder();
const decodificadorTexto = new TextDecoder();

export function concatBytes(...partes: Uint8Array[]): Uint8Array {
  const longitud = partes.reduce((total, parte) => total + parte.length, 0);
  const resultado = new Uint8Array(longitud);
  let desplazamiento = 0;

  for (const parte of partes) {
    resultado.set(parte, desplazamiento);
    desplazamiento += parte.length;
  }

  return resultado;
}

export function encodeString(valor: string): Uint8Array {
  const bytes = codificadorTexto.encode(valor);
  const longitud = new Uint8Array(4);
  new DataView(longitud.buffer).setUint32(0, bytes.length, true);
  return concatBytes(longitud, bytes);
}

export function encodeU16(valor: number): Uint8Array {
  const bytes = new Uint8Array(2);
  new DataView(bytes.buffer).setUint16(0, valor, true);
  return bytes;
}

export function encodeU32(valor: number): Uint8Array {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, valor, true);
  return bytes;
}

export function encodeI64(valor: number): Uint8Array {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setBigInt64(0, BigInt(valor), true);
  return bytes;
}

export function encodePublicKey(valor: PublicKey): Uint8Array {
  return new Uint8Array(valor.toBuffer());
}

export function aSnakeCase(nombre: string): string {
  return nombre.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

export function instructionDiscriminator(nombre: string): Uint8Array {
  const nombreRust = aSnakeCase(nombre);
  if (!nombresInstrucciones.has(nombreRust)) {
    throw new Error(`Instruccion desconocida en el IDL: ${nombreRust}`);
  }
  return sha256(codificadorTexto.encode(`global:${nombreRust}`)).slice(0, 8);
}

export function accountDiscriminator(nombre: string): Uint8Array {
  if (!nombresCuentas.has(nombre)) {
    throw new Error(`Cuenta desconocida en el IDL: ${nombre}`);
  }
  return sha256(codificadorTexto.encode(`account:${nombre}`)).slice(0, 8);
}

export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, indice) => byte === b[indice]);
}

export class Lector {
  private desplazamiento = 0;

  constructor(private readonly datos: Uint8Array) {}

  bytes(longitud: number): Uint8Array {
    if (this.desplazamiento + longitud > this.datos.length) {
      throw new Error("Datos insuficientes para decodificar la cuenta");
    }
    const resultado = this.datos.slice(this.desplazamiento, this.desplazamiento + longitud);
    this.desplazamiento += longitud;
    return resultado;
  }

  u8(): number {
    return this.bytes(1)[0];
  }

  u16(): number {
    const bytes = this.bytes(2);
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint16(0, true);
  }

  u32(): number {
    const bytes = this.bytes(4);
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint32(0, true);
  }

  i64(): number {
    const bytes = this.bytes(8);
    return Number(
      new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getBigInt64(0, true)
    );
  }

  publicKey(): PublicKey {
    return new PublicKey(this.bytes(32));
  }

  publicKeys(cantidad: number): PublicKey[] {
    const resultados: PublicKey[] = [];
    for (let indice = 0; indice < cantidad; indice += 1) {
      resultados.push(this.publicKey());
    }
    return resultados;
  }

  string(): string {
    return decodificadorTexto.decode(this.bytes(this.u32()));
  }

  vectorPublicKeys(): PublicKey[] {
    return this.publicKeys(this.u32());
  }
}
