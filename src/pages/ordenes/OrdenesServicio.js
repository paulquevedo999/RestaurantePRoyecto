// QSoft | LISTADO DE ÓRDENES ABIERTAS
// El editor NO se duplica. Abre NewOrden.js mediante /editarOrden/:id.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import Spinner from "../../componets/Spinner.js";
import { serviceProceso } from "../../services/ServiceProceso";
// Comparte el lector de órdenes, la precuenta y la impresión térmica del editor.
import { leerSesion, cargarOrdenAbierta, crearTicketExistente, TicketGuardado } from "./NewOrden";
import { FaArrowLeft, FaClipboardList, FaPen, FaPlus, FaPrint, FaSearch, FaSyncAlt, FaTable, FaUser, FaExclamationTriangle } from "react-icons/fa";

const panel = "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm";
const input = "min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40";
const texto = (v) => v == null ? "" : String(v);
const normalizar = (v) => texto(v).trim().toLocaleUpperCase("es-EC");
const numero = (v) => v == null || texto(v).trim() === "" ? NaN : Number(v);
const moneda = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatMoney = (v) => Number.isFinite(numero(v)) ? moneda.format(numero(v)) : "—";
const nombreCli = (c) => [c?.nombre, c?.apellido].filter(Boolean).join(" ") || "Sin nombre";
const errorTexto = (e) => texto(e?.response?.data?.message || e?.response?.data?.error || e?.message || "No se pudo completar la operación.");

function lista(res, nombre) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.rows)) return res.rows;
  throw new Error("Respuesta no reconocida de " + nombre + ".");
}

function Carga({ label = "Cargando..." }) {
  return <div className="flex min-h-40 flex-col items-center justify-center gap-3 p-5 text-sm text-slate-500">
    <Spinner /><span>{label}</span>
  </div>;
}

function Vacio({ Icon = FaClipboardList, titulo, detalle }) {
  return <div className="flex min-h-40 flex-col items-center justify-center gap-2 p-6 text-center">
    <Icon className="text-3xl text-slate-300" /><p className="font-bold text-slate-700">{titulo}</p>
    {detalle && <p className="text-sm text-slate-500">{detalle}</p>}
  </div>;
}

function ErrorBanner({ error, onRetry }) {
  return <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
    <span className="flex items-center gap-2"><FaExclamationTriangle className="shrink-0" />{error}</span>
    {onRetry && <button type="button" className={btn} onClick={onRetry}><FaSyncAlt /> Reintentar</button>}
  </div>;
}

function PanelOrdenes({ sesion }) {
  const agenciaId = sesion.agenciaId;
  const navigate = useNavigate();
  const [ordenes, setOrdenes] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const req = useRef(0);
  const [precuenta, setPrecuenta] = useState(null);
  const [precuentaCargando, setPrecuentaCargando] = useState(null);
  const precuentaReq = useRef(0);
  const consultandoPrecuenta = useRef(false);

  const cargar = useCallback(async () => {
    const turno = ++req.current;
    setCargando(true); setError("");
    try {
      const res = lista(await serviceProceso.vermesaafacturar(agenciaId), "órdenes abiertas");
      if (turno !== req.current) return;
      setOrdenes(res.filter((o) => o?.id != null));
    } catch (e) {
      if (turno === req.current) { setError(errorTexto(e)); setOrdenes([]); }
    } finally { if (turno === req.current) setCargando(false); }
  }, [agenciaId]);

  useEffect(() => {
    cargar();
    return () => { req.current++; precuentaReq.current++; consultandoPrecuenta.current = false; };
  }, [cargar]);

  // Consulta de solo lectura: trae el detalle completo de la orden abierta.
  // No crea órdenes, no cobra, no factura y no cambia el estado de la mesa.
  async function verPrecuenta(orden) {
    if (consultandoPrecuenta.current || precuenta) return;
    consultandoPrecuenta.current = true;
    const turno = ++precuentaReq.current;
    setPrecuentaCargando(orden.id);
    try {
      const snapshot = await cargarOrdenAbierta(agenciaId, orden.id);
      if (turno !== precuentaReq.current) return;
      if (!snapshot.detalles.length) throw new Error("La orden no tiene productos registrados.");
      setPrecuenta(crearTicketExistente(snapshot, sesion, "precuenta"));
    } catch (e) {
      if (turno === precuentaReq.current) {
        await Swal.fire("No se pudo consultar la precuenta", errorTexto(e), "error");
      }
    } finally {
      if (turno === precuentaReq.current) {
        consultandoPrecuenta.current = false;
        setPrecuentaCargando(null);
      }
    }
  }

  const filtradas = useMemo(() => {
    const q = normalizar(busqueda);
    return ordenes.filter((o) => [o.id, o.secuencia, o.mesa?.nombre, o.mesa?.type,
      o.cliente?.cedula, nombreCli(o.cliente)].some((x) => normalizar(x).includes(q)));
  }, [ordenes,busqueda]);

  return <div className="min-h-screen bg-slate-100 text-slate-800">
    <nav className="flex flex-wrap items-center justify-between gap-3 bg-[#142234] px-4 py-4 text-white">
      <h1 className="flex items-center gap-2 text-sm font-bold uppercase"><FaClipboardList /> Órdenes de servicio</h1>
      <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20" onClick={() => navigate("/dashboard")}><FaArrowLeft /> Menú principal</button>
    </nav>
    <main className="mx-auto max-w-[1560px] space-y-4 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-2xl font-bold tracking-tight text-slate-900">Órdenes abiertas</h2>
          <p className="mt-1 text-sm text-slate-500">{ordenes.length} pendientes de facturación</p></div>
        <button type="button" className={primary} onClick={() => navigate("/newOrden")}><FaPlus /> Nueva orden</button>
      </div>
      <div className={panel + " flex flex-wrap items-center gap-2 p-3"}>
        <div className="relative min-w-[180px] flex-1">
          <FaSearch className="absolute left-3 top-3.5 text-slate-400" />
          <input className={input + " pl-9"} placeholder="Buscar mesa, cliente o número de orden" aria-label="Buscar órdenes" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <button type="button" className={btn} onClick={cargar} disabled={cargando}><FaSyncAlt /> Actualizar</button>
      </div>
      {error && <ErrorBanner error={error} onRetry={cargar} />}
      {cargando ? <Carga label="Consultando órdenes abiertas..." /> : filtradas.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtradas.map((o) => <article key={o.id} className={panel + " flex flex-col gap-3 p-4"}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase text-slate-500">Orden #{o.secuencia || o.id}</p>
                <h3 className="mt-1 break-words text-lg font-bold text-slate-900">{o.mesa?.nombre || "Servicio"}</h3>
              </div>
              <span className="shrink-0 rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">Abierta</span>
            </div>
            <p className="flex items-center gap-2 text-sm text-slate-600"><FaTable className="shrink-0 text-teal-700" />{o.mesa?.type || "Servicio"}</p>
            <p className="flex min-w-0 items-center gap-2 text-sm text-slate-600"><FaUser className="shrink-0 text-teal-700" /><span className="truncate">{nombreCli(o.cliente)}</span></p>
            <div className="flex flex-wrap items-end justify-between gap-2 border-t border-slate-100 pt-3">
              <div><p className="text-xs text-slate-500">Total</p><strong className="text-2xl tabular-nums text-slate-900">{formatMoney(o.total)}</strong></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={btn + " min-w-0 text-amber-700"} disabled={precuentaCargando != null} onClick={() => navigate("/editarOrden/" + encodeURIComponent(String(o.id)))}><FaPen className="shrink-0" /> Editar</button>
              <button type="button" className={btn + " min-w-0 border-teal-200 text-teal-700 hover:bg-teal-50"} disabled={precuentaCargando != null} onClick={() => verPrecuenta(o)}><FaPrint className="shrink-0" /> {precuentaCargando === o.id ? "Cargando..." : "Precuenta"}</button>
            </div>
          </article>)}
        </div>
      ) : <div className={panel}><Vacio titulo={error ? "No se pudo consultar" : busqueda ? "Sin coincidencias" : "Sin órdenes abiertas"} detalle={busqueda ? "Prueba con otro término de búsqueda." : "Crea una orden o actualiza la lista."} /></div>}
    </main>
    {precuenta && <TicketGuardado ticket={precuenta} onClose={() => setPrecuenta(null)} />}
  </div>;
}

export default function OrdenesServicio() {
  const navigate = useNavigate();
  const [sesion] = useState(leerSesion);
  if (!sesion) return <div className="p-6 text-center"><Vacio titulo="Sesión no disponible" detalle="Inicia sesión para continuar." /><button className={primary} onClick={() => navigate("/login")}>Iniciar sesión</button></div>;
  return <PanelOrdenes sesion={sesion} />;
}
