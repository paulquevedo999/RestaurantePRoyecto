// ==========================================================================
// QSoft | NUEVA ORDEN DE SERVICIO - React + JavaScript + Tailwind CSS
// Mantiene la pantalla de tres columnas y el plano táctil de mesas aprobado.
// No usa canvas, jQuery ni las clases de Angular. Reutiliza los servicios
// Axios, JWT, SweetAlert2, Spinner y React Icons de los módulos anteriores.
// ==========================================================================

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import Swal from "sweetalert2";
import Spinner from "../../componets/Spinner.js";
import { serviceProceso } from "../../services/ServiceProceso";
import { serviceProducto } from "../../services/ServiceProducto";
import { serviceCategoria } from "../../services/serviceCategoria";
import { serviceCliente } from "../../services/ServiceCliente";
import { serviceCiudad } from "../../services/ServiceCiudad";
import { serviceOrden } from "../../services/ServiceOrden";
import { serviceNotas } from "../../services/ServiceNotas";
import { serviceNotificar } from "../../services/ServiceNotificar";
import {
  FaArrowLeft, FaArrowRight, FaCalendarAlt, FaCheck, FaCheckCircle,
  FaChevronRight, FaClipboardList, FaCommentAlt, FaExclamationTriangle,
  FaFolderOpen, FaListUl, FaMinus, FaPen, FaPlus, FaSave, FaSearch,
  FaShoppingBag, FaSyncAlt, FaTable, FaThLarge, FaTimes, FaTrash,
  FaTruck, FaUser, FaUserPlus, FaUtensils, FaPercentage, FaPrint,
} from "react-icons/fa";

// 1. ESTILOS DEL PROYECTO
const input = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100 disabled:opacity-60";
const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45";
const panel = "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm";
const th = "px-2 py-3 text-left text-[11px] font-bold uppercase tracking-wide text-slate-200";
const money = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatMoney = (n) => Number.isFinite(Number(n)) ? money.format(Number(n)) : "—";
const texto = (v) => v == null ? "" : String(v);
const idTexto = (id) => id == null ? "" : String(id);
const idRelacion = (v) => v && typeof v === "object" ? v.id : v;
const numero = (v) => v == null || texto(v).trim() === "" ? NaN : Number(v);
const flag = (v) => v === true || v === 1 || ["1", "si", "sí", "true"].includes(texto(v).trim().toLowerCase());
const normalizar = (v) => texto(v).trim().toLocaleUpperCase("es");
const fechaHoy = () => new Intl.DateTimeFormat("es-EC", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Guayaquil" }).format(new Date());

function leerSesion() {
  try {
    const token = localStorage.getItem("token");
    const d = token ? jwtDecode(token) : null;
    if (!d || d.usuarioId == null || d.usuarioAgenciaid == null) return null;
    // Reconstruye los objetos que en Angular provenían de AuthService.usuario.
    // No se envía el JWT ni información de firmas electrónicas en el cuerpo.
    const agencia = {
      id: d.usuarioAgenciaid,
      ruc: d.usuarioAgenciaruc,
      nombreComercial: d.usuarioNombreComercial,
      razonSocial: d.usuarioRazonSocial,
      telefono: d.usuarioAgenciatelefono,
      direccionMatriz: d.UsuarioAgenciaMatriz,
      direccionSucursal: d.UsuarioAgenciaSucursal,
      opt2: d.UsuarioAgenciaopt2,
      modoR: d.UsuarioAgenciamodoR,
      adicional1: d.UsuarioAgenciaadicional1,
      adicional2: d.UsuarioAgenciaadiconal2,
      ambiente: d.UsuarioAmbiente,
    };
    const usuario = {
      id: d.usuarioId,
      cedula: d.usuariocedula,
      email: d.usuarioemail,
      nombre: d.usuarioname,
      apellido: d.usuarioapellido,
      agencia,
    };
    return { agencia, usuario, agenciaId: agencia.id };
  } catch {
    return null;
  }
}

function lista(res, nombre) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.rows)) return res.rows;
  throw new Error("El servicio de " + nombre + " no devolvió una lista.");
}
function errorTexto(e) {
  const d = e?.response?.data;
  return typeof d?.error === "string" ? d.error : typeof d?.message === "string" ? d.message :
    typeof d?.msm === "string" ? d.msm : typeof d === "string" ? d : e?.message || "Ocurrió un error.";
}
const alertaError = (title, e) => Swal.fire({ title, text: errorTexto(e), icon: "error" });
const aviso = (title, text) => Swal.fire({ title, text, icon: "warning" });
const exito = (title) => Swal.fire({ title, icon: "success", timer: 1400, showConfirmButton: false });

// 2. FUNCIONES PURAS: importes y datos del detalle.
// Angular registra un detalle separado por cada toque (con comentarios propios).
function calcularOrden(detalles, descuento) {
  const sub = detalles.reduce((s, d) => {
    const precio = numero(d.precio), cantidad = numero(d.cantidad);
    if (!Number.isFinite(precio) || precio < 0 || !Number.isInteger(cantidad) || cantidad < 1) {
      throw new Error("La orden contiene un precio o una cantidad no válidos.");
    }
    return s + precio * cantidad;
  }, 0);
  const porcentaje = numero(descuento);
  if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) throw new Error("El descuento debe estar entre 0 y 100.");
  const redondear = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const subtotal = redondear(sub);
  const totaldescuento = redondear(subtotal * porcentaje / 100);
  // El TS compartido no agrega IVA a la orden: subtotal menos descuento.
  return { subtotal, descuento: porcentaje, totaldescuento, impuesto: 0, total: redondear(subtotal - totaldescuento) };
}

function construirOrden({ sesion, cliente, mesa, detalles, nota, descuento }) {
  if (!sesion?.agenciaId || !sesion?.usuario?.id) throw new Error("La sesión no está disponible.");
  if (cliente?.id == null || idTexto(cliente.id) === "0") throw new Error("Selecciona un cliente registrado.");
  if (mesa?.id == null) throw new Error("Selecciona una mesa o servicio disponible.");
  if (!detalles.length) throw new Error("Añade al menos un producto.");
  const totales = calcularOrden(detalles, descuento);
  // Campos establecidos explícitamente por FuncionGrabarOrden() Angular.
  // El cobro queda en cero porque el pago anticipado está comentado en el TS.
  return {
    id: 0,
    cliente, mesa,
    detalle: detalles.map(({ producto, precio, cantidad, comentario }) => ({
      product: producto, precio: Number(precio), cantidad, comentario: texto(comentario),
    })),
    nota: texto(nota),
    subtotal: totales.subtotal, descuento: totales.descuento,
    impuesto: totales.impuesto, total: totales.total,
    agenc: sesion.agencia, usuario: sesion.usuario,
    cobro: [{ id: 0, valor: 0 }],
  };
}

// 3. COMPONENTES VISUALES REUTILIZABLES
function Carga({ text = "Cargando..." }) {
  return <div className="flex min-h-32 flex-col items-center justify-center gap-2 p-4 text-sm text-slate-500"><Spinner /><span>{text}</span></div>;
}
function Vacio({ Icon = FaClipboardList, title, detail }) {
  return <div className="flex min-h-40 flex-col items-center justify-center gap-2 p-5 text-center">
    <Icon className="text-3xl text-slate-300" aria-hidden="true" />
    <p className="font-semibold text-slate-700">{title}</p>
    {detail && <p className="max-w-xs text-xs text-slate-500">{detail}</p>}
  </div>;
}
function Modal({ title, subtitle, onClose, busy = false, wide = false, children }) {
  const id = useId();
  const ref = useRef(null);
  useEffect(() => {
    const anterior = document.activeElement;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => { document.body.style.overflow = scroll; anterior?.focus?.(); };
  }, []);
  useEffect(() => {
    const keyboard = (e) => {
      if (Swal.isVisible()) return;
      if (e.key === "Escape" && !busy) { e.preventDefault(); onClose(); }
      if (e.key === "Tab") {
        const focusables = Array.from(ref.current?.querySelectorAll("button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex='0']") ?? []).filter((v) => v.getClientRects().length > 0);
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (!first) { e.preventDefault(); return; }
        if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", keyboard);
    return () => document.removeEventListener("keydown", keyboard);
  }, [onClose, busy]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-2 md:p-5" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={"flex max-h-[94vh] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl outline-none " + (wide ? "max-w-[1450px]" : "max-w-2xl")}>
        <header className="flex shrink-0 items-center justify-between gap-2 bg-[#142234] px-4 py-3 text-white sm:px-6">
          <div><h2 id={id} className="text-lg font-bold">{title}</h2>{subtitle && <p className="text-xs text-slate-300">{subtitle}</p>}</div>
          <button type="button" aria-label="Cerrar" onClick={onClose} disabled={busy} className="rounded-lg bg-slate-700 p-2 hover:bg-slate-600 disabled:opacity-40"><FaTimes /></button>
        </header>
        <div className="min-h-0 overflow-y-auto p-3 sm:p-5">{children}</div>
      </section>
    </div>, document.body
  );
}
function Campo({ label, children }) {
  return <label className="block min-w-0 space-y-1 text-xs font-semibold text-slate-600"><span>{label}</span>{children}</label>;
}
function IconBtn({ Icon, title, onClick, disabled, color = "gray" }) {
  const style = color === "red" ? "bg-rose-50 text-rose-600 hover:bg-rose-100" :
    color === "yellow" ? "bg-slate-100 text-amber-600 hover:bg-amber-100" :
    color === "green" ? "bg-teal-50 text-teal-700 hover:bg-teal-100" : "bg-slate-100 text-slate-700 hover:bg-slate-200";
  return <button type="button" title={title} aria-label={title} onClick={onClick} disabled={disabled}
    className={"inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-30 " + style}><Icon aria-hidden="true" /></button>;
}
function ErrorBanner({ text, retry }) {
  return <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
    <span><FaExclamationTriangle className="mr-1 inline" /> {text}</span>
    {retry && <button type="button" className={btn} onClick={retry}><FaSyncAlt /> Reintentar</button>}
  </div>;
}

// 4. SELECTOR DE MESAS.
// La disponibilidad se confirma con vermesasDisponibles, como en Angular.
// verprocesos complementa el plano. Un proceso no devuelto en la lista de
// disponibles NO se considera seleccionable aunque el otro servicio falle.
const TIPOS = [
  { id: "TODOS", nombre: "Todos", Icon: FaThLarge },
  { id: "MESA", nombre: "Mesas", Icon: FaUtensils },
  { id: "BARRA", nombre: "Barra", Icon: FaTable },
  { id: "DELIVERY", nombre: "Delivery", Icon: FaTruck },
  { id: "PARA LLEVAR", nombre: "Para llevar", Icon: FaShoppingBag },
];

function tipoProceso(p) {
  const t = normalizar(p?.type);
  return t || "MESA";
}

function combinarProcesos(todos, disponibles) {
  // Se conserva el objeto original entregado por vermesasDisponibles
  // para enviarlo al backend; el estado es únicamente de presentación.
  const disp = new Map(disponibles.filter((p) => p?.id != null).map((p) => [idTexto(p.id), p]));
  const combinado = new Map(todos.filter((p) => p?.id != null && (p.activo == null || flag(p.activo))).map((p) => [idTexto(p.id), p]));
  disp.forEach((p, id) => combinado.set(id, { ...combinado.get(id), ...p }));
  return Array.from(combinado.values()).map((p) => {
    const disponible = disp.has(idTexto(p.id));
    // El borrador React suministrado usa estado:true para ocupadas.
    // Si no conocemos el estado y no está disponible, mostrar "No disponible".
    const ocupado = !disponible && flag(p.estado);
    return { proceso: p, original: disp.get(idTexto(p.id)) || p, disponible, estado: disponible ? "Disponible" : ocupado ? "Ocupada" : "No disponible", ocupado };
  });
}

function geometriaPlano(items) {
  // Mantiene los pares x,y de Angular (1000 x 500). Amplía el plano solo
  // cuando dos posiciones originales dejarían tarjetas táctiles solapadas.
  const puntos = items.map((m, i) => {
    const px = numero(m.proceso.x), py = numero(m.proceso.y);
    return { ...m, x: Number.isFinite(px) && px >= 0 ? px : (i % 6) * 155 + 20,
      y: Number.isFinite(py) && py >= 0 ? py : Math.floor(i / 6) * 110 + 20,
      sinCoord: !Number.isFinite(px) || !Number.isFinite(py) || px < 0 || py < 0 };
  });
  let escala = 1;
  // Limita aumentos extremos; la vista de lista siempre es accesible.
  for (let i = 0; i < puntos.length; i++) {
    for (let j = i + 1; j < puntos.length; j++) {
      const dx = Math.abs(puntos[i].x - puntos[j].x), dy = Math.abs(puntos[i].y - puntos[j].y);
      if (!dx && !dy) continue;
      const necesario = Math.min(dx ? 104 / dx : Infinity, dy ? 100 / dy : Infinity);
      if (Number.isFinite(necesario)) escala = Math.max(escala, Math.min(3, necesario));
    }
  }
  const w = Math.max(1000, ...puntos.map((p) => p.x * escala + 112)) + 18;
  const h = Math.max(500, ...puntos.map((p) => p.y * escala + 104)) + 18;
  const solapado = puntos.some((a, i) => puntos.slice(i + 1).some((b) =>
    Math.abs(a.x - b.x) * escala < 104 && Math.abs(a.y - b.y) * escala < 100));
  return { puntos, escala, width: w, height: h, solapado };
}

// Símbolos tipo plano de restaurante, dibujados con CSS (sin assets externos).
function MesaIcono({ tipo, color = "teal" }) {
  if (tipo !== "MESA") {
    const I = tipo === "BARRA" ? FaTable : tipo === "DELIVERY" ? FaTruck : FaShoppingBag;
    return <I aria-hidden="true" className={"text-[28px] " + (color === "red" ? "text-rose-500" : color === "gray" ? "text-slate-400" : "text-teal-700")} />;
  }
  const centro = color === "red" ? "bg-rose-400" : color === "gray" ? "bg-slate-400" : "bg-teal-600";
  const silla = color === "red" ? "bg-rose-200" : color === "gray" ? "bg-slate-200" : "bg-teal-200";
  return <span aria-hidden="true" className="relative block h-12 w-12">
    <span className={"absolute left-[8px] top-[8px] h-8 w-8 rounded-full ring-1 ring-white " + centro}><span className="absolute inset-[5px] rounded-full border border-white/80" /></span>
    <span className={"absolute left-[16px] top-0 h-1.5 w-4 rounded-full " + silla} />
    <span className={"absolute bottom-0 left-[16px] h-1.5 w-4 rounded-full " + silla} />
    <span className={"absolute left-0 top-[16px] h-4 w-1.5 rounded-full " + silla} />
    <span className={"absolute right-0 top-[16px] h-4 w-1.5 rounded-full " + silla} />
  </span>;
}

function TarjetaProceso({ item, seleccionado, onClick, plano = false }) {
  const color = item.disponible ? "teal" : item.ocupado ? "red" : "gray";
  const style = seleccionado ? "border-teal-700 bg-teal-50 ring-2 ring-teal-300" :
    item.disponible ? "border-teal-200 bg-white hover:border-teal-500 hover:bg-teal-50" :
    item.ocupado ? "border-rose-200 bg-rose-50" : "border-slate-300 bg-slate-100";
  return <button type="button" aria-label={item.proceso.nombre + ": " + item.estado}
    aria-pressed={seleccionado} disabled={!item.disponible} onClick={onClick} title={item.estado}
    className={"relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border p-1 text-center shadow-sm disabled:cursor-not-allowed " + style + (plano ? " h-[92px] w-[96px]" : " min-h-[108px] w-full")}>
    {seleccionado && <FaCheckCircle className="absolute right-1.5 top-1.5 text-teal-700" />}
    <MesaIcono tipo={tipoProceso(item.proceso)} color={color} />
    <span className="max-w-full truncate text-[11px] font-bold text-slate-800">{item.proceso.nombre}</span>
    <span className={"text-[9px] font-semibold " + (item.disponible ? "text-teal-700" : item.ocupado ? "text-rose-600" : "text-slate-500")}>{seleccionado ? "Seleccionada" : item.estado}</span>
  </button>;
}

function SelectorMesas({ agenciaId, actual, onSelect, onClose }) {
  const [items, setItems] = useState([]);
  const [seleccion, setSeleccion] = useState(actual ? idTexto(actual.id) : "");
  const [tipo, setTipo] = useState("TODOS");
  const [q, setQ] = useState("");
  const [vista, setVista] = useState("plano");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [avisoPlano, setAvisoPlano] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let vigente = true;
    setCargando(true); setError(""); setAvisoPlano(""); setItems([]);
    Promise.allSettled([serviceProceso.verprocesos(agenciaId), serviceProceso.vermesasDisponibles(agenciaId)]).then(([rTodos, rDisponibles]) => {
      if (!vigente) return;
      if (rDisponibles.status === "rejected") {
        setError("No se pudo confirmar la disponibilidad. " + errorTexto(rDisponibles.reason)); return;
      }
      try {
        const disp = lista(rDisponibles.value, "mesas disponibles");
        let todos = [];
        if (rTodos.status === "fulfilled") {
          try { todos = lista(rTodos.value, "procesos"); } catch { setAvisoPlano("Solo se muestran procesos disponibles."); }
        } else setAvisoPlano("Solo se muestran procesos disponibles.");
        const next = combinarProcesos(todos, disp);
        setItems(next);
        setSeleccion((old) => next.some((m) => m.disponible && idTexto(m.proceso.id) === old) ? old : "");
      } catch (e) { setError(errorTexto(e)); }
    }).finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [agenciaId, reload]);

  const filtrados = useMemo(() => items.filter((m) =>
    (tipo === "TODOS" || tipoProceso(m.proceso) === tipo) &&
    normalizar(m.proceso.nombre).includes(normalizar(q))), [items, tipo, q]);
  const plano = useMemo(() => geometriaPlano(filtrados), [filtrados]);
  const vistaReal = plano.solapado ? "lista" : vista;
  const sel = items.find((m) => m.disponible && idTexto(m.proceso.id) === seleccion);
  const disponibles = items.filter((m) => m.disponible).length;
  const ocupadas = items.filter((m) => m.ocupado).length;
  const noDisponibles = items.length - disponibles - ocupadas;
  return (
    <Modal title="Seleccionar mesa o servicio" subtitle="Nueva orden de servicio" onClose={onClose} wide>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 text-xs font-semibold text-slate-500">Tipo de atención</p>
          <div className="flex flex-wrap gap-2">{TIPOS.map(({ id, nombre, Icon }) => (
            <button type="button" key={id} aria-pressed={tipo === id} onClick={() => setTipo(id)}
              className={tipo === id ? primary : btn}><Icon /> {nombre}</button>
          ))}</div>
        </div>
        <div className="flex min-w-[220px] flex-1 items-center gap-2 sm:max-w-md">
          <label className="relative flex-1"><FaSearch className="absolute left-3 top-3.5 text-slate-400" /><input className={input + " pl-9"} placeholder="Buscar mesa o servicio" aria-label="Buscar mesa" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <IconBtn Icon={FaSyncAlt} title="Actualizar disponibilidad" onClick={() => setReload((n) => n + 1)} disabled={cargando} />
        </div>
      </div>
      {error && <ErrorBanner text={error} retry={() => setReload((n) => n + 1)} />}
      {avisoPlano && <p className="mb-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">{avisoPlano}</p>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_285px]">
        <section className={panel + " overflow-hidden bg-slate-50"}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-3">
            <h3 className="font-bold text-slate-800">Plano del local</h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-teal-600" /> Disponibles</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-rose-500" /> Ocupadas</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-400" /> No disponibles</span>
            </div>
            <div className="hidden gap-1 sm:flex">
              <button type="button" aria-pressed={vistaReal === "plano"} disabled={plano.solapado} onClick={() => setVista("plano")} className={vistaReal === "plano" ? primary : btn}><FaThLarge /> Plano</button>
              <button type="button" aria-pressed={vistaReal === "lista"} onClick={() => setVista("lista")} className={vistaReal === "lista" ? primary : btn}><FaListUl /> Lista</button>
            </div>
          </div>
          {plano.solapado && <p className="px-3 py-2 text-xs text-amber-800">Hay ubicaciones superpuestas. Se muestra la lista para que todas las mesas sean accesibles.</p>}
          {cargando ? <Carga text="Consultando disponibilidad..." /> : filtrados.length ? (
            <>
              <div className={(vistaReal === "plano" ? "hidden sm:block" : "hidden") + " max-h-[53vh] overflow-auto"}>
                <div className="relative bg-slate-50" style={{ width: plano.width, height: plano.height, backgroundImage: "radial-gradient(#dce5e7 1px, transparent 1px)", backgroundSize: "20px 20px" }}>
                  {plano.puntos.map((m) => <div key={m.proceso.id} className="absolute" style={{ left: m.x * plano.escala + 10, top: m.y * plano.escala + 10 }}>
                    <TarjetaProceso item={m} plano seleccionado={idTexto(m.proceso.id) === seleccion} onClick={() => setSeleccion(idTexto(m.proceso.id))} />
                  </div>)}
                </div>
              </div>
              <div className={(vistaReal === "lista" ? "grid" : "grid sm:hidden") + " max-h-[53vh] grid-cols-2 gap-2 overflow-auto p-3 sm:grid-cols-3 xl:grid-cols-5"}>
                {filtrados.map((m) => <TarjetaProceso key={m.proceso.id} item={m} seleccionado={idTexto(m.proceso.id) === seleccion} onClick={() => setSeleccion(idTexto(m.proceso.id))} />)}
              </div>
            </>
          ) : <Vacio Icon={FaTable} title={error ? "No se pudo cargar la disponibilidad" : "No hay mesas o servicios"} detail={q ? "Prueba con otra búsqueda." : "Actualiza para consultar nuevamente."} />}
        </section>
        <aside className={panel + " self-start space-y-3 p-4"}>
          <h3 className="font-bold text-slate-900">Selección actual</h3>
          {sel ? (
            <>
              <div className="flex flex-col items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-5 text-center">
                <MesaIcono tipo={tipoProceso(sel.proceso)} />
                <p className="break-words text-xl font-bold text-teal-900">{sel.proceso.nombre}</p>
                <span className="flex items-center gap-1 text-xs font-semibold text-teal-700"><FaCheckCircle /> Disponible</span>
              </div>
              <p className="flex justify-between gap-2 text-xs text-slate-500">Tipo de servicio <strong className="text-slate-800">{tipoProceso(sel.proceso)}</strong></p>
              <button type="button" className={primary + " w-full"} disabled={cargando || !!error} onClick={() => onSelect(sel.proceso)}>Seleccionar servicio <FaArrowRight /></button>
              <button type="button" className={btn + " w-full"} onClick={() => setSeleccion("")}>Cancelar selección</button>
            </>
          ) : <Vacio Icon={FaTable} title="Elige una ubicación" detail="Selecciona una mesa o servicio disponible." />}
        </aside>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs font-semibold text-slate-600">
        <div className="flex flex-wrap gap-4"><span className="text-teal-700">{disponibles} disponibles</span><span className="text-rose-600">{ocupadas} ocupadas</span>{noDisponibles > 0 && <span>{noDisponibles} no disponibles</span>}</div>
        <button type="button" className={btn} onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}

// 5. CLIENTES: usa los mismos campos y servicios del formulario de Angular.
const TIPOS_ID = ["04-RUC", "05-CEDULA", "06-PASAPORTE", "07-CONSUMIDOR FINAL", "08-IDENT EXT"];
function clienteVacio(agenciaId) {
  return { id: 0, tipo: "1", cedula: "", codigo: "", nombre: "", apellido: "", telefono: "", fijo: "", direccion: "", email: "", provincia: "", ciudad: "", clienteagenciaId: agenciaId };
}
function clienteForm(c, agenciaId) {
  return c ? {
    ...clienteVacio(agenciaId), id: c.id,
    cedula: texto(c.cedula), codigo: TIPOS_ID.find((t) => t.slice(0, 2) === texto(c.codigo).slice(0, 2)) || texto(c.codigo), nombre: texto(c.nombre), apellido: texto(c.apellido),
    telefono: texto(c.telefono), fijo: texto(c.fijo), direccion: texto(c.direccion), email: texto(c.email),
    provincia: idTexto(idRelacion(c.ciudad?.provincia ?? c.provincia)),
    ciudad: idTexto(idRelacion(c.ciudad)),
    clienteagenciaId: c.clienteagenciaId ?? agenciaId,
  } : clienteVacio(agenciaId);
}
function validarCliente(form, provincias, ciudades, agenciaId) {
  const c = { ...form, cedula: form.cedula.trim(), nombre: normalizar(form.nombre), apellido: normalizar(form.apellido) };
  const codigo = c.codigo.slice(0, 2);
  const idValido = codigo === "04" ? /^\d{13}$/.test(c.cedula) : codigo === "05" ? /^\d{10}$/.test(c.cedula) :
    codigo === "07" ? c.cedula === "9999999999999" : (codigo === "06" || codigo === "08") && c.cedula.length > 0;
  if (!idValido) throw new Error("Verifica el código y la identificación del cliente.");
  if (!c.nombre || !c.apellido || !c.telefono.trim()) throw new Error("Completa nombres, apellidos y teléfono.");
  const provincia = provincias.find((p) => idTexto(p.id) === idTexto(c.provincia));
  const ciudad = ciudades.find((p) => idTexto(p.id) === idTexto(c.ciudad));
  if (!provincia || !ciudad) throw new Error("Selecciona la provincia y ciudad.");
  return { ...c, provincia: provincia.id, ciudad: ciudad.id, clienteagenciaId: agenciaId };
}

function EditorCliente({ cliente, agenciaId, onClose, onGuardado }) {
  const [form, setForm] = useState(() => clienteForm(cliente, agenciaId));
  const [provincias, setProvincias] = useState([]);
  const [ciudades, setCiudades] = useState([]);
  const [configError, setConfigError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [ciudadesLoading, setCiudadesLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const lock = useRef(false);
  const cambiar = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  useEffect(() => {
    let vigente = true; setCargando(true); setConfigError("");
    serviceCiudad.listarProvincias().then((r) => { if (vigente) setProvincias(lista(r, "provincias")); })
      .catch((e) => { if (vigente) setConfigError(errorTexto(e)); }).finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [reload]);
  useEffect(() => {
    let vigente = true; setCiudades([]);
    if (!form.provincia) { setCiudadesLoading(false); return () => { vigente = false; }; }
    setCiudadesLoading(true);
    serviceCiudad.verCiudadxProvincia(form.provincia).then((r) => {
      if (!vigente) return;
      const lis = lista(r, "ciudades"); setCiudades(lis);
      setForm((p) => ({ ...p, ciudad: lis.some((c) => idTexto(c.id) === idTexto(p.ciudad)) ? p.ciudad : idTexto(lis[0]?.id) }));
    }).catch((e) => { if (vigente) setConfigError(errorTexto(e)); }).finally(() => { if (vigente) setCiudadesLoading(false); });
    return () => { vigente = false; };
  }, [form.provincia, reload]);

  async function guardar(e) {
    e.preventDefault();
    if (lock.current) return;
    let datos;
    try { datos = validarCliente(form, provincias, ciudades, agenciaId); }
    catch (err) { await aviso("Verifica el cliente", err.message); return; }
    lock.current = true; setBusy(true);
    try {
      if (cliente) await serviceCliente.Editar(datos, form.id);
      else await serviceCliente.Nuevo(datos);
      // Recupera el registro completo antes de seleccionarlo para la orden.
      let resultado = null;
      try {
        const res = await serviceCliente.BuscarxCedula(datos.cedula, agenciaId, "1");
        resultado = lista(res, "cliente").find((c) => texto(c.cedula) === datos.cedula) || null;
      } catch { /* La escritura tuvo éxito, no se vuelve a ejecutar. */ }
      await exito("Cliente guardado");
      onGuardado(resultado, datos.cedula);
    } catch (err) { await alertaError("No se pudo guardar el cliente", err); }
    finally { lock.current = false; setBusy(false); }
  }
  return (
    <Modal title={cliente ? "Editar cliente" : "Nuevo cliente"} onClose={onClose} busy={busy}>
      {configError && <ErrorBanner text={configError} retry={() => setReload((n) => n + 1)} />}
      <form className="space-y-4" onSubmit={guardar}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Campo label="Tipo de identificación"><select className={input} required value={form.codigo} onChange={(e) => cambiar("codigo", e.target.value)}>
            <option value="">Selecciona</option>{TIPOS_ID.map((t) => <option key={t} value={t}>{t}</option>)}
          </select></Campo>
          {[["cedula", "Cédula / RUC", true], ["nombre", "Nombres", true], ["apellido", "Apellidos", true], ["telefono", "Teléfono", true], ["fijo", "Teléfono fijo", false], ["direccion", "Dirección", false], ["email", "Correo electrónico", false]].map(([k, label, required]) =>
            <Campo key={k} label={label}><input className={input} required={required} type={k === "email" ? "email" : "text"} value={form[k]} onChange={(e) => cambiar(k, e.target.value)} /></Campo>)}
          <Campo label="Provincia"><select className={input} required disabled={cargando} value={form.provincia} onChange={(e) => setForm((p) => ({ ...p, provincia: e.target.value, ciudad: "" }))}>
            <option value="">Selecciona</option>{provincias.map((p) => <option key={p.id} value={idTexto(p.id)}>{p.nombre}</option>)}
          </select></Campo>
          <Campo label="Ciudad"><select className={input} required disabled={ciudadesLoading} value={form.ciudad} onChange={(e) => cambiar("ciudad", e.target.value)}>
            <option value="">Selecciona</option>{ciudades.map((c) => <option key={c.id} value={idTexto(c.id)}>{c.nombre}</option>)}
          </select></Campo>
        </div>
        <div className="flex justify-end gap-2 border-t pt-3"><button type="button" className={btn} onClick={onClose} disabled={busy}>Cancelar</button><button type="submit" className={primary} disabled={busy || cargando || ciudadesLoading}><FaSave /> Grabar cliente</button></div>
      </form>
    </Modal>
  );
}

function SelectorCliente({ agenciaId, onSelect, onClose }) {
  const [criterio, setCriterio] = useState("");
  const [tipo, setTipo] = useState("identificacion");
  const [resultado, setResultado] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [buscado, setBuscado] = useState(false);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(null);
  const ticket = useRef(0);
  const montado = useRef(true);
  useEffect(() => { montado.current = true; return () => { montado.current = false; ticket.current += 1; }; }, []);

  async function buscar(criterioOverride, tipoOverride, seleccionar = false) {
    const q = texto(criterioOverride ?? criterio).trim();
    const modo = tipoOverride ?? tipo;
    if (q.length < 2) { await aviso("Buscar cliente", "Ingresa al menos dos caracteres."); return; }
    const req = ++ticket.current;
    setBuscando(true); setBuscado(true); setError(""); setResultado([]);
    try {
      const r = modo === "identificacion" ? await serviceCliente.BuscarxCedula(q, agenciaId, "1") :
        await serviceCliente.BuscarxnombreApellido(q.toUpperCase(), agenciaId, "1");
      if (!montado.current || req !== ticket.current) return;
      const datos = lista(r, "clientes"); setResultado(datos);
      if (seleccionar) {
        const exacto = datos.find((c) => texto(c.cedula) === q);
        if (exacto) onSelect(exacto);
      }
    } catch (err) { if (montado.current && req === ticket.current) setError(errorTexto(err)); }
    finally { if (montado.current && req === ticket.current) setBuscando(false); }
  }
  if (editor) return <EditorCliente agenciaId={agenciaId} cliente={editor.cliente} onClose={() => setEditor(null)} onGuardado={(c, identificacion) => {
    if (c) onSelect(c); else { setEditor(null); setCriterio(identificacion); setTipo("identificacion"); buscar(identificacion, "identificacion"); }
  }} />;
  return (
    <Modal title="Seleccionar cliente" onClose={onClose} wide>
      <form onSubmit={(e) => { e.preventDefault(); buscar(); }} className="mb-3 flex flex-wrap items-end gap-2">
        <select className={input + " sm:max-w-[200px]"} value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo de búsqueda"><option value="identificacion">Cédula / RUC</option><option value="nombre">Nombre / apellido</option></select>
        <input className={input + " min-w-[160px] flex-1"} value={criterio} onChange={(e) => setCriterio(e.target.value)} placeholder="Buscar cliente" aria-label="Buscar cliente" />
        <button type="submit" className={primary} disabled={buscando}><FaSearch /> Buscar</button>
        <button type="button" className={btn} disabled={buscando} onClick={() => buscar("9999999999999", "identificacion", true)}><FaUser /> Consumidor final</button>
        <button type="button" className={btn} onClick={() => setEditor({ cliente: null })}><FaUserPlus /> Nuevo</button>
      </form>
      {error && <ErrorBanner text={error} />}
      {buscando ? <Carga text="Buscando clientes..." /> : resultado.length ? (
        <div className="max-h-[52vh] overflow-auto rounded-lg border border-slate-200">
          <table className="min-w-[560px] w-full text-left text-sm">
            <thead className="bg-slate-800"><tr><th className={th}>Identificación</th><th className={th}>Cliente</th><th className={th}>Teléfono</th><th className={th}>Acciones</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{resultado.map((c) => <tr key={c.id} className="hover:bg-slate-50"><td className="p-3">{c.cedula}</td><td className="p-3 font-semibold">{c.nombre} {c.apellido}</td><td className="p-3">{c.telefono}</td><td className="p-3"><div className="flex gap-2"><button type="button" className={primary} onClick={() => onSelect(c)}><FaCheck /> Seleccionar</button><IconBtn Icon={FaPen} color="yellow" title="Editar cliente" onClick={() => setEditor({ cliente: c })} /></div></td></tr>)}</tbody>
          </table>
        </div>
      ) : <Vacio Icon={FaUser} title={buscado ? "Sin clientes encontrados" : "Busca un cliente registrado"} detail="Consulta por identificación o nombre." />}
    </Modal>
  );
}

// 6. NOTAS DEL PEDIDO Y DEL DETALLE
function EditorNota({ titulo, inicial, agenciaId, rapidas, onSave, onClose }) {
  const [nota, setNota] = useState(texto(inicial));
  const [notas, setNotas] = useState([]);
  const [loading, setLoading] = useState(!!rapidas);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!rapidas) return undefined;
    let vigente = true;
    serviceNotas.leer(agenciaId).then((r) => { if (vigente) setNotas(lista(r, "notas")); })
      .catch((e) => { if (vigente) setError(errorTexto(e)); })
      .finally(() => { if (vigente) setLoading(false); });
    return () => { vigente = false; };
  }, [agenciaId, rapidas]);

  return <Modal title={titulo} onClose={onClose}>
    <div className="space-y-3">
      {rapidas && <><p className="text-xs font-semibold text-slate-500">Notas rápidas</p>{loading ? <Carga text="Cargando notas..." /> : <div className="flex flex-wrap gap-2">
        {notas.map((n, i) => { const t = typeof n === "string" ? n : texto(n.nota); return t ? <button type="button" key={n?.id ?? i} className={btn} onClick={() => setNota((prev) => (prev.trim() + " " + t).trim())}>{t}</button> : null; })}
      </div>}{error && <p className="text-xs text-amber-700">No se cargaron notas rápidas: {error}. Puedes escribir una nota manual.</p>}</>}
      <Campo label="Comentario"><textarea rows={4} className={input} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej. SIN CEBOLLA" /></Campo>
      <div className="flex justify-end gap-2"><button type="button" className={btn} onClick={onClose}>Cancelar</button><button type="button" className={primary} onClick={() => onSave(nota.trim())}><FaSave /> Aplicar nota</button></div>
    </div>
  </Modal>;
}

function EditorDescuento({ inicial, onSave, onClose }) {
  const [valor, setValor] = useState(texto(inicial));
  async function aplicar(e) {
    e.preventDefault();
    const n = numero(valor);
    if (!Number.isFinite(n) || n < 0 || n > 100) { await aviso("Descuento inválido", "Ingresa un valor entre 0 y 100."); return; }
    onSave(n);
  }
  return <Modal title="Descuento de la orden" onClose={onClose}>
    <form className="space-y-4" onSubmit={aplicar}>
      <Campo label="Porcentaje de descuento (%)"><input type="number" min="0" max="100" step="any" required className={input} value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
      <div className="flex justify-end gap-2"><button type="button" className={btn} onClick={onClose}>Cancelar</button><button type="submit" className={primary}><FaCheck /> Aplicar</button></div>
    </form>
  </Modal>;
}


// 6B. TICKET TÉRMICO DE LA ORDEN GUARDADA (no es una factura fiscal).
// El navegador imprime a través del driver de Windows/macOS. El tamaño real
// de papel se selecciona en el driver; aquí se ajusta el ancho imprimible.
const escaparTicket = (valor) => texto(valor).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function referenciaTicket(res) {
  // El backend puede devolver la orden directamente o dentro de una propiedad.
  // No fabricar números de orden si no hay un identificador devuelto.
  const ordenes = [res, res?.data, res?.orden];
  for (const r of ordenes) {
    if (!r || typeof r !== "object") continue;
    for (const n of [r.secuencia, r.numeroOrden, r.id]) {
      if ((typeof n === "number" || typeof n === "string") &&
          texto(n).trim() && texto(n).trim() !== "0") return texto(n).trim();
    }
  }
  return "";
}

function construirHtmlTicket(ticket, papel = 80, controles = false) {
  const orden = ticket.orden;
  const mm = Number(papel) === 58 ? 48 : 72; // área imprimible habitual
  const e = escaparTicket;
  const agencia = orden.agenc || {};
  const cliente = [orden.cliente?.nombre, orden.cliente?.apellido].filter(Boolean).join(" ");
  const usuario = [orden.usuario?.nombre, orden.usuario?.apellido].filter(Boolean).join(" ");
  const subtotal = Number(orden.subtotal);
  const descuento = Number(orden.descuento);
  const valorDescuento = Math.round((subtotal * descuento / 100 + Number.EPSILON) * 100) / 100;
  const cabecera = agencia.nombreComercial || agencia.razonSocial || "Orden de servicio";
  const fecha = new Intl.DateTimeFormat("es-EC", {
    dateStyle: "short", timeStyle: "short", timeZone: "America/Guayaquil",
  }).format(new Date(ticket.fecha));
  // Cada producto conserva su propia cantidad y comentario.
  const items = orden.detalle.map((d) => `
    <div class="item">
      <div class="nombre">${e(d.product?.nombre || "Producto")}</div>
      <div class="fila"><span>${e(d.cantidad)} × ${e(formatMoney(d.precio))}</span>
      <strong>${e(formatMoney(Number(d.cantidad) * Number(d.precio)))}</strong></div>
      ${d.comentario ? `<div class="comentario">Nota: ${e(d.comentario)}</div>` : ""}
    </div>`).join("");
  const info = (etiqueta, dato) => dato ? `<div class="meta"><b>${etiqueta}:</b> ${e(dato)}</div>` : "";
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Ticket - QSoft</title>
    <style>
      *{box-sizing:border-box}
      html,body{margin:0;padding:0;background:#f1f5f9;color:#111}
      body{font-family:Arial,Helvetica,sans-serif;font-size:${mm === 48 ? 10 : 12}px;line-height:1.35}
      .ticket{width:${mm}mm;max-width:100%;margin:16px auto;background:#fff;padding:3mm 2mm 4mm;overflow-wrap:anywhere}
      .centro{text-align:center}
      h1{font-size:1.35em;line-height:1.15;margin:0 0 5px}
      h2{font-size:1.1em;margin:0 0 4px}
      p{margin:3px 0}
      .linea{border:0;border-top:1px dashed #222;margin:8px 0}
      .meta{margin:2px 0}
      .fila{display:flex;align-items:baseline;justify-content:space-between;gap:6px;margin:2px 0}
      .fila span{min-width:0;overflow-wrap:anywhere}
      .fila strong{white-space:nowrap}
      .item{padding:4px 0;break-inside:avoid;page-break-inside:avoid}
      .nombre{font-weight:700}
      .comentario{padding-left:4px;font-style:italic;white-space:pre-wrap;overflow-wrap:anywhere}
      .total{font-size:1.4em;font-weight:bold;margin:5px 0}
      .pie{font-size:.9em}
      .controles{display:flex;justify-content:center;gap:8px;padding:12px}
      button{border:1px solid #cbd5e1;background:white;padding:10px 14px;border-radius:7px;font:inherit;cursor:pointer}
      #imprimir-ticket{background:#0f766e;color:white;border-color:#0f766e}
      @page{size:auto;margin:0}
      @media print{
        html,body{background:#fff;margin:0;padding:0;width:auto}
        .controles{display:none!important}
        .ticket{width:${mm}mm;max-width:100%;margin:0 auto;padding:2mm 1mm 3mm}
        .totales{break-inside:avoid;page-break-inside:avoid}
      }
    </style></head><body>
    ${controles ? '<nav class="controles"><button id="imprimir-ticket">Imprimir ticket</button><button id="cerrar-ticket">Cerrar</button></nav>' : ""}
    <article class="ticket">
      <header class="centro">
        <h1>${e(cabecera)}</h1>
        ${agencia.ruc ? `<p>RUC: ${e(agencia.ruc)}</p>` : ""}
        ${agencia.direccionSucursal || agencia.direccionMatriz ? `<p>${e(agencia.direccionSucursal || agencia.direccionMatriz)}</p>` : ""}
        ${agencia.telefono ? `<p>Tel: ${e(agencia.telefono)}</p>` : ""}
        <hr class="linea">
        <h2>ORDEN DE SERVICIO</h2>
        ${ticket.referencia ? `<p>Orden: ${e(ticket.referencia)}</p>` : ""}
      </header>
      ${info("Fecha", fecha)}
      ${info("Mesa / servicio", orden.mesa?.nombre)}
      ${info("Cliente", cliente)}
      ${info("Identificación", orden.cliente?.cedula)}
      ${info("Atendió", usuario)}
      <hr class="linea">
      <div class="fila"><b>Cant. × precio</b><b>Importe</b></div>
      ${items}
      <hr class="linea">
      <section class="totales">
        <div class="fila"><span>Subtotal</span><strong>${e(formatMoney(subtotal))}</strong></div>
        ${descuento > 0 ? `<div class="fila"><span>Descuento (${e(descuento)}%)</span><strong>-${e(formatMoney(valorDescuento))}</strong></div>` : ""}
        ${Number(orden.impuesto) > 0 ? `<div class="fila"><span>Impuestos</span><strong>${e(formatMoney(orden.impuesto))}</strong></div>` : ""}
        <div class="fila total"><span>TOTAL</span><strong>${e(formatMoney(orden.total))}</strong></div>
      </section>
      ${orden.nota ? `<p class="comentario"><b>Nota:</b> ${e(orden.nota)}</p>` : ""}
      <hr class="linea"><footer class="centro pie">
        <p>Comprobante interno de la orden.</p><p>No es factura ni constancia de pago.</p>
      </footer>
    </article></body></html>`;
}

// Abre una ventana exclusiva para el ticket desde un clic real. Así el
// navegador no imprime el catálogo ni el resto de la página de órdenes.
// Si el navegador bloquea ventanas emergentes, se usa el iframe del modal.
function imprimirTicket(ticket, papel, frame) {
  let ventana = null;
  try { ventana = window.open("", "_blank", "width=520,height=760"); } catch { /* usar iframe */ }
  if (ventana) {
    try {
      ventana.opener = null;
      ventana.document.open();
      ventana.document.write(construirHtmlTicket(ticket, papel, true));
      ventana.document.close();
      // Los controles permiten volver a intentar una impresión cancelada.
      ventana.document.getElementById("imprimir-ticket").addEventListener("click", () => ventana.print());
      ventana.document.getElementById("cerrar-ticket").addEventListener("click", () => ventana.close());
      ventana.focus();
      ventana.setTimeout(() => { if (!ventana.closed) ventana.print(); }, 150);
      return;
    } catch {
      try { ventana.close(); } catch { /* continuar con iframe */ }
    }
  }
  if (!frame?.contentWindow || !frame.contentDocument?.querySelector(".ticket")) {
    throw new Error("La vista del ticket aún no está disponible. Intenta nuevamente o habilita las ventanas emergentes.");
  }
  frame.contentWindow.focus();
  frame.contentWindow.print();
}

function TicketGuardado({ ticket, onClose }) {
  const [papel, setPapel] = useState(() => {
    try { return localStorage.getItem("qsoft.ticket.papel") === "58" ? 58 : 80; }
    catch { return 80; }
  });
  const frame = useRef(null);
  const html = useMemo(() => construirHtmlTicket(ticket, papel), [ticket, papel]);
  function cambiarPapel(v) {
    setPapel(v);
    try { localStorage.setItem("qsoft.ticket.papel", String(v)); } catch { /* conservar en memoria */ }
  }
  function imprimir() {
    try { imprimirTicket(ticket, papel, frame.current); }
    catch (e) { alertaError("No se pudo abrir la impresión", e); }
  }

  return <Modal title="Orden guardada" subtitle="Ticket de la orden de servicio" onClose={onClose}>
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm font-semibold text-teal-800">
        <FaCheckCircle className="shrink-0" /> La orden fue registrada correctamente{ticket.referencia ? " · N.º " + ticket.referencia : ""}.
      </div>
      {ticket.errorNotifica && <ErrorBanner text={"La orden está guardada, pero no se envió la notificación: " + ticket.errorNotifica} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-700">Ancho del rollo térmico</span>
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
          {[58, 80].map((p) => <button key={p} type="button" aria-pressed={papel === p} onClick={() => cambiarPapel(p)}
            className={"rounded-md px-3 py-2 text-xs font-bold " + (papel === p ? "bg-white text-teal-800 shadow-sm" : "text-slate-500 hover:text-slate-800")}>{p} mm</button>)}
        </div>
      </div>
      <iframe ref={frame} title="Vista previa del ticket térmico" srcDoc={html} sandbox="allow-same-origin allow-modals"
        className="h-[40vh] min-h-[240px] w-full rounded-lg border border-slate-200 bg-slate-100" />
      <p className="text-xs text-slate-500">Selecciona la impresora térmica y el mismo tamaño de papel en el diálogo de impresión. Usa escala 100 % y desactiva encabezados y pies de página.</p>
      <div className="flex flex-col-reverse gap-2 border-t pt-3 sm:flex-row sm:justify-end">
        <button type="button" className={btn} onClick={onClose}><FaArrowLeft /> Menú principal</button>
        <button type="button" className={primary} onClick={imprimir}><FaPrint /> Imprimir ticket</button>
      </div>
    </div>
  </Modal>;
}

// 7. PANTALLA PRINCIPAL DE ÓRDENES
function ModuloOrden({ sesion }) {
  const navigate = useNavigate();
  const [categorias, setCategorias] = useState([]);
  const [categoriaId, setCategoriaId] = useState("");
  const [productos, setProductos] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargandoCategorias, setCargandoCategorias] = useState(false);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [errorCategorias, setErrorCategorias] = useState("");
  const [errorProductos, setErrorProductos] = useState("");
  const [recargarCategorias, setRecargarCategorias] = useState(0);
  const [recargarProductos, setRecargarProductos] = useState(0);
  const [cliente, setCliente] = useState(null);
  const [mesa, setMesa] = useState(null);
  const [detalles, setDetalles] = useState([]);
  const [descuento, setDescuento] = useState(0);
  const [nota, setNota] = useState("");
  const [modal, setModal] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [ticket, setTicket] = useState(null);
  const registroGuardadoRef = useRef(false);
  const bloqueado = guardando || !!ticket;
  const secuencia = useRef(0);
  const guardandoRef = useRef(false);

  useEffect(() => {
    let vigente = true; setCargandoCategorias(true); setErrorCategorias("");
    serviceCategoria.get_catgoria(sesion.agenciaId).then((r) => {
      if (!vigente) return;
      const lis = lista(r, "categorías").filter((c) => c.activo == null || flag(c.activo));
      setCategorias(lis);
      setCategoriaId((old) => lis.some((c) => idTexto(c.id) === old) ? old : "");
    }).catch((e) => { if (vigente) setErrorCategorias(errorTexto(e)); })
      .finally(() => { if (vigente) setCargandoCategorias(false); });
    return () => { vigente = false; };
  }, [sesion.agenciaId, recargarCategorias]);

  useEffect(() => {
    let vigente = true;
    setProductos([]); setErrorProductos("");
    if (!categoriaId) { setCargandoProductos(false); return () => { vigente = false; }; }
    setCargandoProductos(true);
    serviceProducto.listarProductos(categoriaId).then((r) => {
      if (vigente) setProductos(lista(r, "productos").filter((p) => p.activo == null || flag(p.activo)));
    }).catch((e) => { if (vigente) setErrorProductos(errorTexto(e)); })
      .finally(() => { if (vigente) setCargandoProductos(false); });
    return () => { vigente = false; };
  }, [categoriaId, recargarProductos]);

  const categoria = categorias.find((c) => idTexto(c.id) === categoriaId);
  const visibles = useMemo(() => {
    const q = normalizar(busqueda);
    return productos.filter((p) => [p.nombre, p.codigoP, p.descripcion].some((v) => normalizar(v).includes(q)));
  }, [productos, busqueda]);
  const totales = useMemo(() => calcularOrden(detalles, descuento), [detalles, descuento]);

  function elegirCategoria(id) {
    if (id === categoriaId) return;
    setProductos([]); setBusqueda(""); setCategoriaId(idTexto(id)); setCargandoProductos(true);
  }
  function agregar(p) {
    if (guardandoRef.current || registroGuardadoRef.current || cargandoProductos) return;
    const precio = numero(p.precio);
    if (!Number.isFinite(precio) || precio < 0) { aviso("Precio incorrecto", "El producto no dispone de un precio válido."); return; }
    const uid = ++secuencia.current;
    // Se conserva una línea por toque, igual al Angular (permite comentarios distintos).
    setDetalles((prev) => [...prev, { uid, producto: p, precio, cantidad: 1, comentario: "" }]);
  }
  function cambiarCantidad(uid, delta) {
    if (guardandoRef.current || registroGuardadoRef.current) return;
    setDetalles((prev) => prev.flatMap((d) => d.uid !== uid ? [d] :
      d.cantidad + delta < 1 ? [] : [{ ...d, cantidad: d.cantidad + delta }]));
  }
  function seleccionarMesa(p) {
    setMesa(p); setModal(null);
    // Al elegir el proceso, Angular vuelve a consultar las categorías.
    setRecargarCategorias((n) => n + 1);
  }
  function cerrarModal() { if (!guardandoRef.current) setModal(null); }

  async function salir() {
    if (guardandoRef.current || registroGuardadoRef.current) return;
    if (detalles.length || cliente || mesa || nota || descuento) {
      const r = await Swal.fire({ title: "¿Salir de la orden?", text: "Se perderán los cambios que no has guardado.", icon: "question", showCancelButton: true, confirmButtonText: "Salir", cancelButtonText: "Continuar" });
      if (!r.isConfirmed) return;
    }
    navigate("/dashboard");
  }

  async function guardarOrden() {
    if (guardandoRef.current || registroGuardadoRef.current) return;
    let payload;
    try { payload = construirOrden({ sesion, cliente, mesa, detalles, nota, descuento }); }
    catch (e) { await aviso("Completa la orden", e.message); return; }

    guardandoRef.current = true; setGuardando(true);
    let enviandoOrden = false;
    try {
      const r = await Swal.fire({ title: "¿Grabar orden de servicio?", text: "Cliente: " + cliente.nombre + " " + texto(cliente.apellido) + " · " + mesa.nombre + " · " + formatMoney(totales.total), icon: "question", showCancelButton: true, confirmButtonText: "Sí, generar orden", cancelButtonText: "Cancelar" });
      if (!r.isConfirmed) return;

      // Revalidar el servicio seleccionado ANTES del POST, nunca elegir una
      // mesa que ya desapareció de la lista disponible.
      const nuevas = lista(await serviceProceso.vermesasDisponibles(sesion.agenciaId), "mesas disponibles");
      const disponible = nuevas.find((p) => idTexto(p.id) === idTexto(mesa.id));
      if (!disponible) { await aviso("Mesa no disponible", "Selecciona nuevamente la mesa o servicio."); setMesa(null); setModal({ tipo: "mesa" }); return; }
      payload.mesa = disponible;

      // Solo una escritura. La notificación es posterior e independiente.
      enviandoOrden = true;
      const ordenGuardada = await serviceOrden.GenerarNewOrden(payload);
      registroGuardadoRef.current = true;
      const fechaRegistro = new Date().toISOString();
      let errorNotifica = "";
      try { await serviceNotificar.notificarNuevaOrden(ordenGuardada); }
      catch (err) { errorNotifica = errorTexto(err); }
      // No se vuelve a hacer POST para imprimir o reimprimir. El ticket
      // usa el contenido enviado en esta orden, no una venta/factura nueva.
      setTicket({ orden: payload, referencia: referenciaTicket(ordenGuardada),
        fecha: fechaRegistro, errorNotifica });
      setModal(null);
    } catch (err) {
      if (enviandoOrden) {
        await Swal.fire({ title: "No se pudo confirmar el registro", text: errorTexto(err) + ". Revisa el listado de órdenes antes de volver a grabar para evitar duplicados.", icon: "error" });
      } else await alertaError("No se pudo verificar la mesa", err);
    } finally { guardandoRef.current = false; setGuardando(false); }
  }

  return (
    <div className="min-h-screen min-w-0 bg-slate-100 text-slate-800">
      <header className="flex flex-wrap items-center justify-between gap-2 bg-[#142234] px-4 py-3 text-white">
        <div className="flex flex-wrap items-center gap-3"><span className="flex items-center gap-2 text-sm font-bold uppercase"><FaClipboardList /> Orden de servicio</span><span className="flex items-center gap-2 text-xs capitalize text-slate-300 sm:text-sm"><FaCalendarAlt /> {fechaHoy()}</span></div>
        <span className="text-xs font-semibold text-slate-300">QSoft</span>
      </header>

      <main className="mx-auto grid min-w-0 max-w-[1920px] grid-cols-1 gap-3 p-2 md:grid-cols-[minmax(300px,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(350px,500px)_minmax(210px,290px)_minmax(0,1fr)] sm:p-3">
        {/* COLUMNA IZQUIERDA: acciones y detalle del pedido. */}
        <aside className={panel + " order-1 overflow-hidden md:row-span-2 xl:row-span-1"}>
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-2 sm:grid-cols-4">
            {[
              { label: "Mesa", Icon: FaTable, bg: "bg-slate-500 hover:bg-slate-600", fn: () => setModal({ tipo: "mesa" }) },
              { label: "Grabar", Icon: FaSave, bg: "bg-green-600 hover:bg-green-700", fn: guardarOrden },
              { label: "Cliente", Icon: FaUser, bg: "bg-fuchsia-600 hover:bg-fuchsia-700", fn: () => setModal({ tipo: "cliente" }) },
              { label: "Salir", Icon: FaArrowLeft, bg: "bg-red-600 hover:bg-red-700", fn: salir },
            ].map(({ label, Icon, bg, fn }) => <button key={label} type="button" onClick={fn} disabled={bloqueado} className={"flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-lg p-2 text-xs font-bold uppercase text-white disabled:opacity-45 " + bg}><Icon className="text-2xl" /> {label}</button>)}
          </div>
          <div className="space-y-2 border-b border-slate-200 p-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button type="button" disabled={bloqueado} onClick={() => setModal({ tipo: "mesa" })} className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-left hover:border-teal-400"><FaTable className="shrink-0 text-teal-700" /><span className="min-w-0"><span className="block text-[10px] font-semibold text-slate-500">Mesa / servicio</span><span className="block truncate text-xs font-bold">{mesa?.nombre || "Por seleccionar"}</span></span></button>
              <button type="button" disabled={bloqueado} onClick={() => setModal({ tipo: "cliente" })} className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-left hover:border-teal-400"><FaUser className="shrink-0 text-teal-700" /><span className="min-w-0"><span className="block text-[10px] font-semibold text-slate-500">Cliente</span><span className="block truncate text-xs font-bold">{cliente ? cliente.nombre + " " + texto(cliente.apellido) : "Por seleccionar"}</span></span></button>
            </div>
            <div className="flex flex-wrap items-center gap-2"><button type="button" className={btn} disabled={bloqueado} onClick={() => setModal({ tipo: "notaOrden" })}><FaCommentAlt /> Nota</button><button type="button" className={btn} disabled={bloqueado} onClick={() => setModal({ tipo: "descuento" })}><FaPercentage /> Descuento</button></div>
            {nota && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Nota: {nota}</p>}
          </div>
          <div className="max-h-[50vh] overflow-auto">
            {detalles.length ? (
              <table className="min-w-[420px] w-full text-xs">
                <thead className="sticky top-0 bg-[#142234]"><tr><th className={th}>Descripción</th><th className={th + " text-center"}>Cantidad</th><th className={th + " text-right"}>Precio</th><th className={th + " text-right"}>Total</th><th className={th}>Acciones</th></tr></thead>
                <tbody className="divide-y divide-slate-200">{detalles.map((d) => (
                  <tr key={d.uid} className="hover:bg-slate-50">
                    <td className="min-w-[115px] px-2 py-3"><span className="font-bold text-slate-800">{d.producto.nombre}</span>{d.comentario && <p className="mt-1 break-words text-[10px] text-teal-700">{d.comentario}</p>}</td>
                    <td className="p-2"><div className="flex items-center justify-center gap-1"><button type="button" aria-label="Restar cantidad" className="flex h-7 w-7 items-center justify-center rounded bg-slate-100 text-slate-600" onClick={() => cambiarCantidad(d.uid, -1)}><FaMinus /></button><strong>{d.cantidad}</strong><button type="button" aria-label="Sumar cantidad" className="flex h-7 w-7 items-center justify-center rounded bg-teal-50 text-teal-700" onClick={() => cambiarCantidad(d.uid, 1)}><FaPlus /></button></div></td>
                    <td className="whitespace-nowrap p-2 text-right">{formatMoney(d.precio)}</td><td className="whitespace-nowrap p-2 text-right font-bold">{formatMoney(d.precio * d.cantidad)}</td>
                    <td className="p-2"><div className="flex gap-1"><IconBtn Icon={FaCommentAlt} title="Nota de producto" disabled={bloqueado} color="yellow" onClick={() => setModal({ tipo: "notaDetalle", uid: d.uid })} /><IconBtn Icon={FaTrash} color="red" disabled={bloqueado} title="Eliminar línea" onClick={() => setDetalles((prev) => prev.filter((x) => x.uid !== d.uid))} /></div></td>
                  </tr>
                ))}</tbody>
              </table>
            ) : <Vacio title="Orden sin productos" detail="Selecciona una categoría y toca los productos para añadirlos." />}
          </div>
          <div className="space-y-2 border-t border-slate-200 bg-slate-50 p-4">
            <div className="flex justify-between text-sm text-slate-600"><span>Subtotal</span><strong>{formatMoney(totales.subtotal)}</strong></div>
            <div className="flex justify-between text-sm text-slate-600"><span>Descuento ({descuento}%)</span><strong>-{formatMoney(totales.totaldescuento)}</strong></div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-3"><span className="font-bold">TOTAL</span><strong className="text-2xl tabular-nums text-teal-700">{formatMoney(totales.total)}</strong></div>
            <button type="button" className={primary + " w-full"} disabled={bloqueado || !detalles.length} onClick={guardarOrden}><FaSave /> {ticket ? "Orden registrada" : guardando ? "Procesando..." : "Guardar orden"}</button>
          </div>
        </aside>

        {/* COLUMNA CENTRAL: categorías táctiles, dos columnas como en el original. */}
        <section className={panel + " order-2 overflow-hidden"}>
          <div className="flex items-center justify-between border-b border-slate-200 p-3"><h2 className="flex items-center gap-2 font-bold"><FaFolderOpen className="text-teal-700" /> Categorías</h2><IconBtn Icon={FaSyncAlt} title="Recargar categorías" disabled={cargandoCategorias} onClick={() => setRecargarCategorias((n) => n + 1)} /></div>
          {errorCategorias && <div className="p-2"><ErrorBanner text={errorCategorias} retry={() => setRecargarCategorias((n) => n + 1)} /></div>}
          {cargandoCategorias ? <Carga text="Cargando categorías..." /> : categorias.length ? <div className="grid max-h-[76vh] grid-cols-2 gap-2 overflow-auto p-2">
            {categorias.map((c) => <button type="button" key={c.id} disabled={bloqueado} onClick={() => elegirCategoria(c.id)} aria-pressed={categoriaId === idTexto(c.id)}
              className={"flex min-h-[94px] items-center justify-center gap-1 rounded-lg p-2 text-center text-xs font-bold uppercase transition-colors sm:min-h-[112px] " + (categoriaId === idTexto(c.id) ? "bg-teal-700 text-white ring-2 ring-teal-300" : "bg-slate-600 text-sky-100 hover:bg-slate-500")}>
              <span className="min-w-0 break-words">{c.nombre}</span><FaChevronRight className="shrink-0 text-[10px]" />
            </button>)}
          </div> : <Vacio Icon={FaFolderOpen} title="Sin categorías disponibles" />}
        </section>

        {/* COLUMNA DERECHA: productos, colores configurados y búsqueda. */}
        <section className={panel + " order-3 min-w-0 overflow-hidden"}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-3"><h2 className="min-w-0 font-bold text-slate-900">{categoria?.nombre || "Productos"}</h2><span className="text-xs text-slate-500">{visibles.length} productos</span></div>
          <div className="flex items-center gap-2 p-2"><div className="relative flex-1"><FaSearch className="absolute left-3 top-3.5 text-slate-400" /><input className={input + " pl-9"} disabled={bloqueado} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar producto" placeholder="Buscar producto..." /></div><IconBtn Icon={FaSyncAlt} title="Recargar productos" disabled={!categoriaId || cargandoProductos} onClick={() => setRecargarProductos((n) => n + 1)} /></div>
          {errorProductos && <div className="p-2"><ErrorBanner text={errorProductos} retry={() => setRecargarProductos((n) => n + 1)} /></div>}
          {cargandoProductos ? <Carga text="Cargando productos..." /> : visibles.length ? (
            <div className="grid max-h-[76vh] grid-cols-2 gap-2 overflow-auto p-2 sm:grid-cols-3 2xl:grid-cols-4">
              {visibles.map((p) => {
                const col = /^#[0-9a-f]{6}$/i.test(texto(p.color)) ? p.color : "#94a3b8";
                const precioValido = Number.isFinite(numero(p.precio)) && numero(p.precio) >= 0;
                // Tarjeta táctil minimalista: conservamos el color configurado
                // como un pequeño acento, sin hacer oscuro todo el producto.
                return <button type="button" key={p.id} disabled={bloqueado || !precioValido}
                  aria-label={"Añadir " + p.nombre + " · " + formatMoney(p.precio)}
                  onClick={() => agregar(p)}
                  className="group flex min-h-[104px] min-w-0 flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-teal-400 hover:bg-teal-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 active:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[112px]">
                  <div className="flex w-full min-w-0 items-start gap-2">
                    <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: col }} />
                    <span className="min-w-0 break-words text-sm font-semibold leading-snug text-slate-800">{p.nombre}</span>
                  </div>
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-bold tabular-nums text-slate-900 sm:text-base">{precioValido ? formatMoney(p.precio) : "Sin precio"}</span>
                    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-teal-700 transition-colors group-hover:bg-teal-700 group-hover:text-white"><FaPlus className="text-xs" /></span>
                  </div>
                </button>;
              })}
            </div>
          ) : <Vacio Icon={FaUtensils} title={categoriaId ? "Sin productos" : "Selecciona una categoría"} detail={categoriaId && busqueda ? "No se encontraron coincidencias." : "Los productos aparecerán aquí."} />}
        </section>
      </main>
      {ticket && <TicketGuardado ticket={ticket} onClose={() => navigate("/dashboard")} />}
      {modal?.tipo === "mesa" && <SelectorMesas agenciaId={sesion.agenciaId} actual={mesa} onSelect={seleccionarMesa} onClose={cerrarModal} />}
      {modal?.tipo === "cliente" && <SelectorCliente agenciaId={sesion.agenciaId} onSelect={(c) => { setCliente(c); setModal(null); }} onClose={cerrarModal} />}
      {modal?.tipo === "notaOrden" && <EditorNota titulo="Nota de la orden" inicial={nota} agenciaId={sesion.agenciaId} onClose={cerrarModal} onSave={(t) => { setNota(normalizar(t)); setModal(null); }} />}
      {modal?.tipo === "notaDetalle" && <EditorNota titulo="Comentario del producto" inicial={detalles.find((d) => d.uid === modal.uid)?.comentario} agenciaId={sesion.agenciaId} rapidas onClose={cerrarModal} onSave={(t) => { setDetalles((prev) => prev.map((d) => d.uid === modal.uid ? { ...d, comentario: t } : d)); setModal(null); }} />}
      {modal?.tipo === "descuento" && <EditorDescuento inicial={descuento} onClose={cerrarModal} onSave={(n) => { setDescuento(n); setModal(null); }} />}
    </div>
  );
}

// 8. COMPONENTE PARA EL ROUTER
function NewOrden() {
  const navigate = useNavigate();
  const [sesion] = useState(leerSesion);
  if (!sesion) return <div className="m-4 rounded-xl border bg-white p-5 text-center">
    <Vacio title="Sesión no disponible" detail="Inicia sesión para registrar órdenes de servicio." />
    <button type="button" className={primary} onClick={() => navigate("/login")}>Iniciar sesión</button>
  </div>;
  return <ModuloOrden key={sesion.agenciaId} sesion={sesion} />;
}
export default NewOrden;