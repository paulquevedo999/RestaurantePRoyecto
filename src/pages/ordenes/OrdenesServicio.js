// QSoft | LISTADO DE ÓRDENES ABIERTAS
// El editor no se duplica. Abre NewOrden.js mediante /editarOrden/:id.

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import Spinner from "../../componets/Spinner.js";
import { serviceProceso } from "../../services/ServiceProceso";

import {
  leerSesion,
  cargarOrdenAbierta,
  crearTicketExistente,
  TicketGuardado,
} from "./NewOrden";

import {
  FaArrowLeft,
  FaClipboardList,
  FaPen,
  FaPlus,
  FaPrint,
  FaSearch,
  FaSyncAlt,
  FaTable,
  FaUser,
  FaExclamationTriangle,
} from "react-icons/fa";

// ======================================================
// ESTILOS GENERALES
// ======================================================

const panel =
  "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm";

const input =
  "min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

const btn =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40";

const primary =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40";

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

const texto = (v) => (v == null ? "" : String(v));

const normalizar = (v) =>
  texto(v).trim().toLocaleUpperCase("es-EC");

const numero = (v) =>
  v == null || texto(v).trim() === "" ? NaN : Number(v);

// Formato monetario para Ecuador.
const moneda = new Intl.NumberFormat("es-EC", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatMoney = (v) =>
  Number.isFinite(numero(v))
    ? moneda.format(numero(v))
    : "—";

// Obtener nombres y apellidos del cliente.
const nombreCli = (c) =>
  [c?.nombre, c?.apellido].filter(Boolean).join(" ") ||
  "Sin nombre";

// Obtener mensaje de error.
const errorTexto = (e) =>
  texto(
    e?.response?.data?.message ||
      e?.response?.data?.error ||
      e?.message ||
      "No se pudo completar la operación."
  );

// Validar respuesta del backend.
function lista(res, nombre) {
  if (Array.isArray(res)) return res;

  if (Array.isArray(res?.data)) return res.data;

  if (Array.isArray(res?.rows)) return res.rows;

  throw new Error(
    "Respuesta no reconocida de " + nombre + "."
  );
}

// ======================================================
// COMPONENTE DE CARGA
// ======================================================

function Carga({ label = "Cargando..." }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 p-5 text-sm text-slate-500">
      <Spinner />

      <span>{label}</span>
    </div>
  );
}

// ======================================================
// COMPONENTE SIN REGISTROS
// ======================================================

function Vacio({
  Icon = FaClipboardList,
  titulo,
  detalle,
}) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-2 p-6 text-center">
      <Icon className="text-3xl text-slate-300" />

      <p className="font-bold text-slate-700">
        {titulo}
      </p>

      {detalle && (
        <p className="text-sm text-slate-500">
          {detalle}
        </p>
      )}
    </div>
  );
}

// ======================================================
// COMPONENTE PARA MOSTRAR ERRORES
// ======================================================

function ErrorBanner({ error, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
    >
      <span className="flex items-center gap-2">
        <FaExclamationTriangle className="shrink-0" />

        {error}
      </span>

      {onRetry && (
        <button
          type="button"
          className={btn}
          onClick={onRetry}
        >
          <FaSyncAlt />

          Reintentar
        </button>
      )}
    </div>
  );
}

// ======================================================
// PANEL PRINCIPAL DE ÓRDENES
// ======================================================

function PanelOrdenes({ sesion }) {
  const agenciaId = sesion.agenciaId;

  const navigate = useNavigate();

  // Estados principales.
  const [ordenes, setOrdenes] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Estados de la precuenta.
  const [precuenta, setPrecuenta] = useState(null);

  const [precuentaCargando, setPrecuentaCargando] =
    useState(null);

  // ======================================================
  // CONTROL DE CONSULTAS ASÍNCRONAS
  // CORRECCIÓN DEL ERROR ESLINT EN NETLIFY
  // ======================================================

  // Los contadores y el bloqueo se almacenan en un objeto
  // estable para evitar leer ref.current durante el cleanup.

  const control = useRef({
    req: 0,
    precuentaReq: 0,
    consultandoPrecuenta: false,
  });

  // ======================================================
  // CARGAR ÓRDENES ABIERTAS
  // ======================================================

  const cargar = useCallback(async () => {
    const c = control.current;

    const turno = ++c.req;

    setCargando(true);
    setError("");

    try {
      // Consultar las órdenes pendientes de facturación.
      const res = lista(
        await serviceProceso.vermesaafacturar(agenciaId),
        "órdenes abiertas"
      );

      // Ignorar respuestas de consultas anteriores.
      if (turno !== c.req) return;

      setOrdenes(
        res.filter((o) => o?.id != null)
      );

    } catch (e) {

      if (turno === c.req) {
        setError(errorTexto(e));
        setOrdenes([]);
      }

    } finally {

      if (turno === c.req) {
        setCargando(false);
      }

    }

  }, [agenciaId]);

  // ======================================================
  // CARGA INICIAL
  // ======================================================

  useEffect(() => {
    const c = control.current;

    cargar();

    return () => {
      // Invalidar las consultas pendientes cuando
      // el componente se desmonta.
      c.req++;
      c.precuentaReq++;
      c.consultandoPrecuenta = false;
    };

  }, [cargar]);

  // ======================================================
  // CONSULTAR PRECUENTA
  // ======================================================

  // Esta función únicamente consulta datos.
  // No genera facturas, no cobra y no cambia el estado
  // de las mesas ni de las órdenes.

  async function verPrecuenta(orden) {

    const c = control.current;

    // Evitar consultas duplicadas.
    if (c.consultandoPrecuenta || precuenta) {
      return;
    }

    c.consultandoPrecuenta = true;

    const turno = ++c.precuentaReq;

    setPrecuentaCargando(orden.id);

    try {
      // Obtener el detalle actualizado de la orden.
      const snapshot = await cargarOrdenAbierta(
        agenciaId,
        orden.id
      );

      // Verificar que la consulta siga vigente.
      if (turno !== c.precuentaReq) {
        return;
      }

      // Validar que la orden tenga productos.
      if (!snapshot.detalles.length) {
        throw new Error(
          "La orden no tiene productos registrados."
        );
      }

      // Generar información para imprimir la precuenta.
      setPrecuenta(
        crearTicketExistente(
          snapshot,
          sesion,
          "precuenta"
        )
      );

    } catch (e) {

      if (turno === c.precuentaReq) {
        await Swal.fire(
          "No se pudo consultar la precuenta",
          errorTexto(e),
          "error"
        );
      }

    } finally {

      if (turno === c.precuentaReq) {
        c.consultandoPrecuenta = false;
        setPrecuentaCargando(null);
      }

    }
  }

  // ======================================================
  // FILTRAR ÓRDENES
  // ======================================================

  const filtradas = useMemo(() => {

    const q = normalizar(busqueda);

    return ordenes.filter((o) =>
      [
        o.id,
        o.secuencia,
        o.mesa?.nombre,
        o.mesa?.type,
        o.cliente?.cedula,
        nombreCli(o.cliente),
      ].some((x) =>
        normalizar(x).includes(q)
      )
    );

  }, [ordenes, busqueda]);

  // ======================================================
  // INTERFAZ GRÁFICA
  // ======================================================

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">

      {/* BARRA DE NAVEGACIÓN */}

      <nav className="flex flex-wrap items-center justify-between gap-3 bg-[#142234] px-4 py-4 text-white">

        <h1 className="flex items-center gap-2 text-sm font-bold uppercase">
          <FaClipboardList />

          Órdenes de servicio
        </h1>

        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20"
          onClick={() => navigate("/dashboard")}
        >
          <FaArrowLeft />

          Menú principal
        </button>

      </nav>

      {/* CONTENIDO PRINCIPAL */}

      <main className="mx-auto max-w-[1560px] space-y-4 p-3 sm:p-5">

        {/* CABECERA */}

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>

            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Órdenes abiertas
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {ordenes.length} pendientes de facturación
            </p>

          </div>

          {/* NUEVA ORDEN */}

          <button
            type="button"
            className={primary}
            onClick={() => navigate("/newOrden")}
          >
            <FaPlus />

            Nueva orden
          </button>

        </div>

        {/* BUSCADOR DE ÓRDENES */}

        <div
          className={
            panel +
            " flex flex-wrap items-center gap-2 p-3"
          }
        >

          <div className="relative min-w-[180px] flex-1">

            <FaSearch className="absolute left-3 top-3.5 text-slate-400" />

            <input
              className={input + " pl-9"}
              placeholder="Buscar mesa, cliente o número de orden"
              aria-label="Buscar órdenes"
              value={busqueda}
              onChange={(e) =>
                setBusqueda(e.target.value)
              }
            />

          </div>

          {/* ACTUALIZAR LISTADO */}

          <button
            type="button"
            className={btn}
            onClick={cargar}
            disabled={cargando}
          >
            <FaSyncAlt />

            Actualizar
          </button>

        </div>

        {/* MOSTRAR ERROR */}

        {error && (
          <ErrorBanner
            error={error}
            onRetry={cargar}
          />
        )}

        {/* MOSTRAR SPINNER */}

        {cargando ? (

          <Carga label="Consultando órdenes abiertas..." />

        ) : filtradas.length ? (

          /* LISTADO DE ÓRDENES EN TARJETAS */

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

            {filtradas.map((o) => (

              <article
                key={o.id}
                className={
                  panel + " flex flex-col gap-3 p-4"
                }
              >

                {/* INFORMACIÓN DE LA MESA */}

                <div className="flex items-start justify-between gap-2">

                  <div className="min-w-0">

                    <p className="text-xs font-semibold uppercase text-slate-500">
                      Orden #{o.secuencia || o.id}
                    </p>

                    <h3 className="mt-1 break-words text-lg font-bold text-slate-900">
                      {o.mesa?.nombre || "Servicio"}
                    </h3>

                  </div>

                  {/* ESTADO DE LA ORDEN */}

                  <span className="shrink-0 rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">
                    Abierta
                  </span>

                </div>

                {/* TIPO DE SERVICIO */}

                <p className="flex items-center gap-2 text-sm text-slate-600">

                  <FaTable className="shrink-0 text-teal-700" />

                  {o.mesa?.type || "Servicio"}

                </p>

                {/* DATOS DEL CLIENTE */}

                <p className="flex min-w-0 items-center gap-2 text-sm text-slate-600">

                  <FaUser className="shrink-0 text-teal-700" />

                  <span className="truncate">
                    {nombreCli(o.cliente)}
                  </span>

                </p>

                {/* TOTAL DE LA ORDEN */}

                <div className="flex flex-wrap items-end justify-between gap-2 border-t border-slate-100 pt-3">

                  <div>

                    <p className="text-xs text-slate-500">
                      Total
                    </p>

                    <strong className="text-2xl tabular-nums text-slate-900">
                      {formatMoney(o.total)}
                    </strong>

                  </div>

                </div>

                {/* ACCIONES */}

                <div className="grid grid-cols-2 gap-2">

                  {/* EDITAR ORDEN */}

                  <button
                    type="button"
                    className={
                      btn + " min-w-0 text-amber-700"
                    }
                    disabled={precuentaCargando != null}
                    onClick={() =>
                      navigate(
                        "/editarOrden/" +
                        encodeURIComponent(String(o.id))
                      )
                    }
                  >

                    <FaPen className="shrink-0" />

                    Editar

                  </button>

                  {/* IMPRIMIR PRECUENTA */}

                  <button
                    type="button"
                    className={
                      btn +
                      " min-w-0 border-teal-200 text-teal-700 hover:bg-teal-50"
                    }
                    disabled={precuentaCargando != null}
                    onClick={() => verPrecuenta(o)}
                  >

                    <FaPrint className="shrink-0" />

                    {precuentaCargando === o.id
                      ? "Cargando..."
                      : "Precuenta"}

                  </button>

                </div>

              </article>

            ))}

          </div>

        ) : (

          /* NO EXISTEN REGISTROS */

          <div className={panel}>

            <Vacio
              titulo={
                error
                  ? "No se pudo consultar"
                  : busqueda
                  ? "Sin coincidencias"
                  : "Sin órdenes abiertas"
              }
              detalle={
                error
                  ? "Prueba con otro término de búsqueda."
                  : "Crea una orden o actualiza la lista."
              }
            />

          </div>

        )}

      </main>

      {/* MODAL DE PRECUENTA */}

      {precuenta && (

        <TicketGuardado
          ticket={precuenta}
          onClose={() => setPrecuenta(null)}
        />

      )}

    </div>
  );
}

// ======================================================
// COMPONENTE PRINCIPAL Y VALIDACIÓN DE SESIÓN
// ======================================================

export default function OrdenesServicio() {

  const navigate = useNavigate();

  const [sesion] = useState(leerSesion);

  // Si no hay una sesión válida, solicitar inicio de sesión.

  if (!sesion) {

    return (

      <div className="p-6 text-center">

        <Vacio
          titulo="Sesión no disponible"
          detalle="Inicia sesión para continuar."
        />

        <button
          className={primary}
          onClick={() => navigate("/login")}
        >

          Iniciar sesión

        </button>

      </div>

    );

  }

  // Mostrar el panel de órdenes cuando existe sesión.

  return <PanelOrdenes sesion={sesion} />;

}