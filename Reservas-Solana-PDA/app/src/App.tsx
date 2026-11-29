import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { PublicKey, Transaction } from "@solana/web3.js";
import {
  txCrearCliente,
  txCrearNegocio,
  txCrearReserva,
  txConfirmarReserva,
  txCancelarReserva,
  txCambiarHorario
} from "./solana/cliente";
import { pdaNegocio } from "./solana/pda";
import {
  decodificarCliente,
  decodificarNegocio,
  decodificarReserva,
  type ClienteCuenta,
  type NegocioCuenta,
  type ReservaCuenta
} from "./solana/decodificadores";

type ReservaFila = ReservaCuenta & {
  clienteKey: PublicKey;
  clienteNombre: string;
};

function pubkeyDesdeTexto(valor: string, alternativa: PublicKey): PublicKey {
  const texto = valor.trim();
  return texto.length === 0 ? alternativa : new PublicKey(texto);
}

function fechaUnix(valor: string): number {
  const milisegundos = valor.length === 0 ? Date.now() + 3600000 : new Date(valor).getTime();
  return Math.floor(milisegundos / 1000);
}

function textoFecha(segundos: number): string {
  return new Date(segundos * 1000).toLocaleString();
}

function textoEstado(estado: number): string {
  if (estado === 0) return "Pendiente";
  if (estado === 1) return "Confirmada";
  return "Desconocido";
}

export default function App() {
  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction } = useWallet();

  const [nombreNegocio, setNombreNegocio] = useState("Clinica Solana");
  const [nombreCliente, setNombreCliente] = useState("");
  const [clienteWallet, setClienteWallet] = useState("");
  const [codigo, setCodigo] = useState("");
  const [servicio, setServicio] = useState("Consulta general");
  const [fecha, setFecha] = useState("");
  const [duracion, setDuracion] = useState(30);
  const [precio, setPrecio] = useState(250);
  const [idReserva, setIdReserva] = useState(1);
  const [nuevaFecha, setNuevaFecha] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [negocio, setNegocio] = useState<NegocioCuenta | null>(null);
  const [clientes, setClientes] = useState<ClienteCuenta[]>([]);
  const [reservas, setReservas] = useState<ReservaFila[]>([]);

  async function cargarDatos(): Promise<void> {
    if (!publicKey) return;

    const [negocioKey] = pdaNegocio(nombreNegocio, publicKey);
    const cuentaNegocio = await connection.getAccountInfo(negocioKey);

    if (!cuentaNegocio) {
      setNegocio(null);
      setClientes([]);
      setReservas([]);
      setMensaje("No existe un negocio con ese nombre para esta wallet.");
      return;
    }

    const negocioDecodificado = decodificarNegocio(cuentaNegocio.data);
    setNegocio(negocioDecodificado);

    const clientesEncontrados: ClienteCuenta[] = [];
    for (const clienteKey of negocioDecodificado.clientes) {
      const cuentaCliente = await connection.getAccountInfo(clienteKey);
      if (cuentaCliente) {
        clientesEncontrados.push(decodificarCliente(cuentaCliente.data));
      }
    }
    setClientes(clientesEncontrados);

    const reservasEncontradas: ReservaFila[] = [];
    for (const cliente of clientesEncontrados) {
      for (const reservaKey of cliente.reservas) {
        const cuentaReserva = await connection.getAccountInfo(reservaKey);
        if (cuentaReserva) {
          reservasEncontradas.push({
            ...decodificarReserva(cuentaReserva.data),
            clienteKey: reservaKey,
            clienteNombre: cliente.nombre
          });
        }
      }
    }
    setReservas(reservasEncontradas);
  }

  async function ejecutar(transaccion: Transaction): Promise<void> {
    if (!publicKey || !sendTransaction) {
      throw new Error("Conecta Solflare para firmar la operación.");
    }

    const firma = await sendTransaction(transaccion, connection);
    await connection.confirmTransaction(firma, "confirmed");
    setMensaje(`Transacción confirmada: ${firma}`);
    await cargarDatos();
  }

  async function accion(operacion: () => Promise<void>): Promise<void> {
    try {
      setMensaje("Enviando transacción...");
      await operacion();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : String(error));
    }
  }

  function ownerActual(): PublicKey {
    if (!publicKey) throw new Error("Conecta Solflare para firmar la operación.");
    return negocio?.owner ?? publicKey;
  }

  function clienteActual(): PublicKey {
    if (!publicKey) throw new Error("Conecta Solflare para firmar la operación.");
    return pubkeyDesdeTexto(clienteWallet, publicKey);
  }

  function manejarCrearNegocio(): Promise<void> {
    return accion(async () => {
      if (!publicKey) throw new Error("Conecta Solflare para firmar la operación.");
      await ejecutar(txCrearNegocio(publicKey, nombreNegocio));
    });
  }

  function manejarCrearCliente(): Promise<void> {
    return accion(async () => {
      await ejecutar(
        txCrearCliente(ownerActual(), nombreNegocio, clienteActual(), nombreCliente)
      );
    });
  }

  function manejarCrearReserva(): Promise<void> {
    return accion(async () => {
      const id = negocio ? negocio.idCounter + 1 : 1;
      await ejecutar(
        txCrearReserva(
          ownerActual(),
          nombreNegocio,
          clienteActual(),
          id,
          codigo,
          servicio,
          fechaUnix(fecha),
          duracion,
          precio
        )
      );
    });
  }

  function manejarConfirmar(): Promise<void> {
    return accion(async () => {
      await ejecutar(
        txConfirmarReserva(ownerActual(), nombreNegocio, clienteActual(), idReserva)
      );
    });
  }

  function manejarCambiarHorario(): Promise<void> {
    return accion(async () => {
      await ejecutar(
        txCambiarHorario(
          ownerActual(),
          nombreNegocio,
          clienteActual(),
          idReserva,
          fechaUnix(nuevaFecha)
        )
      );
    });
  }

  function manejarCancelar(): Promise<void> {
    return accion(async () => {
      if (!publicKey) throw new Error("Conecta Solflare para firmar la operación.");
      await ejecutar(
        txCancelarReserva(
          publicKey,
          ownerActual(),
          nombreNegocio,
          clienteActual(),
          idReserva
        )
      );
    });
  }

  return (
    <main>
      <header>
        <div>
          <h1>Reservas Solana</h1>
          <p>Proyecto propio de Advanced: negocio, clientes y reservas en Devnet.</p>
        </div>
        <WalletMultiButton />
      </header>

      {mensaje.length > 0 && <p className="mensaje">{mensaje}</p>}

      <section className="panel">
        <h2>Estado del negocio</h2>
        <label>
          Nombre del negocio
          <input
            value={nombreNegocio}
            onChange={(evento) => setNombreNegocio(evento.target.value)}
          />
        </label>
        <div className="acciones">
          <button onClick={() => void manejarCrearNegocio()}>Crear negocio</button>
          <button onClick={() => void cargarDatos()}>Consultar</button>
        </div>
        {negocio && (
          <ul>
            <li>Owner: {negocio.owner.toBase58()}</li>
            <li>Último id de reserva: {negocio.idCounter}</li>
            <li>Clientes: {negocio.clientes.length}</li>
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>Crear cliente</h2>
        <label>
          Wallet del cliente
          <input
            placeholder="Vacío = wallet conectada"
            value={clienteWallet}
            onChange={(evento) => setClienteWallet(evento.target.value)}
          />
        </label>
        <label>
          Nombre
          <input value={nombreCliente} onChange={(evento) => setNombreCliente(evento.target.value)} />
        </label>
        <button onClick={() => void manejarCrearCliente()}>Crear cliente</button>
      </section>

      <section className="panel">
        <h2>Crear reserva</h2>
        <label>
          Wallet del cliente
          <input
            placeholder="Vacío = wallet conectada"
            value={clienteWallet}
            onChange={(evento) => setClienteWallet(evento.target.value)}
          />
        </label>
        <label>
          Código
          <input value={codigo} onChange={(evento) => setCodigo(evento.target.value)} />
        </label>
        <label>
          Servicio
          <input value={servicio} onChange={(evento) => setServicio(evento.target.value)} />
        </label>
        <label>
          Fecha
          <input type="datetime-local" value={fecha} onChange={(evento) => setFecha(evento.target.value)} />
        </label>
        <label>
          Duración (min)
          <input
            type="number"
            min="1"
            value={duracion}
            onChange={(evento) => setDuracion(Number(evento.target.value))}
          />
        </label>
        <label>
          Precio
          <input
            type="number"
            min="1"
            value={precio}
            onChange={(evento) => setPrecio(Number(evento.target.value))}
          />
        </label>
        <button onClick={() => void manejarCrearReserva()}>Crear reserva</button>
      </section>

      <section className="panel">
        <h2>Gestionar reserva</h2>
        <label>
          Id de reserva
          <input
            type="number"
            min="1"
            value={idReserva}
            onChange={(evento) => setIdReserva(Number(evento.target.value))}
          />
        </label>
        <div className="acciones">
          <button onClick={() => void manejarConfirmar()}>Confirmar</button>
          <button onClick={() => void manejarCancelar()}>Cancelar</button>
        </div>
        <label>
          Nueva fecha
          <input
            type="datetime-local"
            value={nuevaFecha}
            onChange={(evento) => setNuevaFecha(evento.target.value)}
          />
        </label>
        <button onClick={() => void manejarCambiarHorario()}>Reprogramar</button>
      </section>

      <section className="panel">
        <h2>Clientes</h2>
        {clientes.length === 0 && <p>Sin clientes para este negocio.</p>}
        {clientes.map((cliente, indice) => (
          <article key={cliente.wallet.toBase58() + indice}>
            <h3>{cliente.nombre}</h3>
            <p>Wallet: {cliente.wallet.toBase58()}</p>
            <p>Reservas: {cliente.reservas.length}</p>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Reservas</h2>
        {reservas.length === 0 && <p>Sin reservas activas.</p>}
        {reservas.map((reserva) => (
          <article key={reserva.clienteKey.toBase58()}>
            <h3>
              #{reserva.idReserva} · {reserva.codigo}
            </h3>
            <p>Cliente: {reserva.clienteNombre}</p>
            <p>Servicio: {reserva.servicio}</p>
            <p>Fecha: {textoFecha(reserva.fecha)}</p>
            <p>
              {reserva.duracionMinutos} min · {reserva.precio} · {textoEstado(reserva.estado)}
            </p>
          </article>
        ))}
      </section>

      {!connected && <p className="mensaje">Conecta Solflare en Devnet para operar.</p>}
    </main>
  );
}
