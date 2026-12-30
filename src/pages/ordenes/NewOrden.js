// ==========================================================================
// QSoft | CREAR Y EDITAR ÓRDENES DE SERVICIO - React + JavaScript + Tailwind CSS
// Mantiene la pantalla de tres columnas y el plano táctil de mesas aprobado.
// No usa canvas, jQuery ni las clases de Angular. Reutiliza los servicios
// Axios, JWT, SweetAlert2, Spinner y React Icons de los módulos anteriores.
// ==========================================================================

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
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
  FaArrowLeft, FaCalendarAlt, FaCheck, FaCheckCircle,
  FaChevronRight, FaClipboardList, FaCommentAlt, FaExclamationTriangle,
  FaFolderOpen, FaListUl, FaMinus, FaPen, FaPlus, FaSave, FaSearch,
  FaShoppingBag, FaSyncAlt, FaTable, FaThLarge, FaTimes, FaTrash,
  FaTruck, FaUser, FaUserPlus, FaUtensils, FaPercentage, FaPrint,
} from "react-icons/fa";

// Backend original: agrega SOLO las líneas con g:false; NO modifica ni borra.
// "agregar" funciona con /actualizarOrden/:idorden para órdenes sin impuestos
// ni descuentos, y conserva intactas todas las líneas existentes.
// Edición completa: requiere la última ruta /actualizarOrdenCompleta/:idorden
// integrada en Orden.js del backend. Si aún no está instalada o probada,
// cambiar temporalmente este valor a "agregar".
const MODO_ACTUALIZACION = "completo";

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

export function leerSesion() {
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

// 2B. DATOS DE EDICIÓN: conserva las líneas e identificadores registrados.
// El estado de edición es local hasta confirmar la operación HTTP.
function transformarDetalleExistente(detalle) {
  return detalle.map((d, i) => {
    // No sustituir el precio histórico por el precio vigente del catálogo.
    const precio = numero(d?.precio);
    const cantidad = numero(d?.cantidad);
    if (d?.product?.id == null || !Number.isFinite(precio) || precio < 0 ||
        !Number.isInteger(cantidad) || cantidad < 1) {
      throw new Error("El detalle de la orden contiene una línea inválida: " + (i + 1));
    }
    return { uid: "existente-" + i, original: d, producto: d.product,
      cantidad, precio, comentario: texto(d.comentario) };
  });
}

function serializarDetalleEdicion(detalles) {
  return detalles.map((d) => {
    if (d?.producto?.id == null || !Number.isInteger(d.cantidad) || d.cantidad < 1 ||
        !Number.isFinite(d.precio) || d.precio < 0) throw new Error("Detalle inválido.");
    // Los datos originales e ID permanecen en las líneas existentes.
    // Las líneas nuevas usan la misma estructura de la creación de una orden.
    if (d.original && d.original.id == null) throw new Error("La línea existente no tiene identificador.");
    return { ...(d.original || {}), product: d.producto,
      cantidad: d.cantidad, precio: d.precio, comentario: texto(d.comentario),
      g: !!d.original };
  });
}

function estadoBooleano(v) {
  if (v === true || v === 1 || v === "1" || v === "true") return true;
  if (v === false || v === 0 || v === "0" || v === "false") return false;
  return null;
}

function detalleProtegido(d) {
  if (!d.original) return false;
  // No editar registros existentes con el backend anterior. En completo,
  // bloquear cobrados, procesados o estados que el reporte no informe.
  return MODO_ACTUALIZACION !== "completo" ||
    estadoBooleano(d.original.cobrado) !== false ||
    estadoBooleano(d.original.procesado) !== false;
}

function revisionDetalle(detalles) {
  return JSON.stringify(detalles.map((d) => JSON.stringify([
    idTexto(d.original?.id), idTexto(d.producto?.id),
    d.cantidad, d.precio, texto(d.comentario),
    estadoBooleano(d.original?.procesado), estadoBooleano(d.original?.cobrado),
  ])).sort());
}

function verificarSoloAgregar(snapshot, detalles) {
  // Ningún registro previo puede faltar o cambiar; g=true en todos ellos.
  const existentes = detalles.filter((d) => !!d.original);
  const nuevos = detalles.filter((d) => !d.original);
  if (!nuevos.length) throw new Error("No hay productos nuevos por registrar.");
  if (huellaEdicion(existentes) !== huellaEdicion(snapshot.detalles)) {
    throw new Error("Tu API actual solo permite agregar productos. No cambies ni retires líneas registradas.");
  }
  if (snapshot.detalles.some((d) => estadoBooleano(d.original?.cobrado) !== false)) {
    throw new Error("La orden tiene líneas cobradas o el backend no informó su estado de cobro.");
  }
  // La ruta legacy recalcula subtotal y total como suma bruta. No utilizarla
  // si podría deshacer un descuento, impuesto u otro ajuste del total.
  const bruto = calcularOrden(snapshot.detalles, 0).subtotal;
  const d = numero(snapshot.orden.descuento), i = numero(snapshot.orden.impuesto);
  const sub = numero(snapshot.orden.subtotal), total = numero(snapshot.orden.total);
  if ((Number.isFinite(d) && d !== 0) || (Number.isFinite(i) && i !== 0) ||
      (Number.isFinite(sub) && Math.abs(sub - bruto) > 0.005) ||
      !Number.isFinite(total) || Math.abs(total - bruto) > 0.005) {
    throw new Error("La orden contiene descuentos, impuestos o totales diferentes. Usa la ruta de edición completa.");
  }
}

function huellaEdicion(detalles, conId = true) {
  return JSON.stringify(detalles.map((d) => JSON.stringify([
    conId ? idTexto(d.original?.id) : "", idTexto(d.producto?.id),
    d.cantidad, d.precio, texto(d.comentario),
  ])).sort());
}

function huellaCabecera(orden) {
  return JSON.stringify([idTexto(orden?.mesa?.id), idTexto(orden?.cliente?.id),
    numero(orden?.total), numero(orden?.descuento), numero(orden?.impuesto), texto(orden?.nota)]);
}

function descuentoEdicion(orden) {
  const d = numero(orden?.descuento);
  return Number.isFinite(d) && d >= 0 && d <= 100 ? d : null;
}

export async function cargarOrdenAbierta(agenciaId, ordenId) {
  // Se valida que la orden todavía está abierta en esta agencia. No se usa
  // vermesasDisponibles: la mesa de una orden existente puede estar ocupada.
  const abiertas = lista(await serviceProceso.vermesaafacturar(agenciaId), "órdenes abiertas");
  const orden = abiertas.find((o) => o?.id != null && idTexto(o.id) === idTexto(ordenId));
  if (!orden) throw new Error("Esta orden ya no está abierta en tu agencia. Regresa al listado.");
  if (orden.mesa?.id == null || orden.cliente?.id == null) {
    throw new Error("La orden no devolvió la mesa o el cliente registrado.");
  }
  const detalles = transformarDetalleExistente(lista(
    await serviceOrden.ReportedetalleOrden(orden.id), "detalle de la orden"));
  return { orden, detalles };
}

async function actualizarDetalleExistente(snapshot, detalles) {
  if (!detalles.length) throw new Error("Una orden abierta no puede quedar vacía.");
  const ordenId = snapshot.orden.id;
  const payload = serializarDetalleEdicion(detalles);
  // Nunca GenerarNewOrden, nunca liberarMesa, nunca notificarNuevaOrden.
  if (MODO_ACTUALIZACION === "completo") {
    if (snapshot.detalles.some((d) => !d.original?.id ||
        estadoBooleano(d.original.cobrado) === null ||
        estadoBooleano(d.original.procesado) === null)) {
      throw new Error("El reporte debe incluir id, cobrado y procesado para todas las líneas.");
    }
    return serviceOrden.ActualizarOrdenCompleta(ordenId, {
      revision: revisionDetalle(snapshot.detalles),
      detalle: payload,
    });
  }
  if (MODO_ACTUALIZACION !== "agregar") throw new Error("Modo de actualización no reconocido.");
  verificarSoloAgregar(snapshot, detalles);
  // El backend actual necesita TODAS las líneas para calcular el total.
  // g:true en antiguas; g:false en nuevas. Enviar solo nuevas bajaría el total.
  return serviceOrden.ActualizarOrden(ordenId, payload);
}

async function verificarActualizacionGuardada(agenciaId, ordenId, detalles, descuento, respuesta) {
  // El listado de abiertas puede omitir el porcentaje. La ruta completa
  // devuelve descuento y total al confirmar la transacción.
  const descuentoConfirmado = descuentoEdicion(respuesta) ?? descuento ?? 0;
  const esperado = calcularOrden(detalles, descuentoConfirmado);
  let confirma;
  // La ruta legacy actual responde antes de que termine bulkCreate.
  // Se relee de forma acotada; jamás se repite el PUT automáticamente.
  const intentos = MODO_ACTUALIZACION === "agregar" ? 4 : 1;
  for (let i = 0; i < intentos; i++) {
    if (i) await new Promise((resolve) => setTimeout(resolve, i * 300));
    confirma = await cargarOrdenAbierta(agenciaId, ordenId);
    const total = numero(confirma.orden.total);
    if (huellaEdicion(confirma.detalles, false) === huellaEdicion(detalles, false) &&
        Number.isFinite(total) && Math.abs(total - esperado.total) < 0.005) return confirma;
  }
  return null;
}

// Comanda adicional: se comparan las líneas registradas antes de guardar
// con las líneas confirmadas después. No comparar por nombre del producto:
// puede repetirse en la misma orden con comentarios independientes.
function detalleAdicionalConfirmado(antes, despues, borrador) {
  const mapear = (filas) => {
    const mapa = new Map();
    for (const d of filas) {
      const id = idTexto(d.original?.id);
      if (!id || id === "0" || mapa.has(id)) {
        throw new Error("No se identificaron de forma única las líneas registradas.");
      }
      mapa.set(id, d);
    }
    return mapa;
  };
  const previos = mapear(antes);
  const confirmados = mapear(despues);
  const conservados = mapear(borrador.filter((d) => !!d.original));
  const nuevosEsperados = borrador.filter((d) => !d.original);
  const nuevosConfirmados = despues.filter((d) => !previos.has(idTexto(d.original.id)));

  // Si no se puede atribuir una línea nueva a este guardado, no imprimirla.
  if (huellaEdicion(nuevosConfirmados, false) !== huellaEdicion(nuevosEsperados, false)) {
    throw new Error("Las líneas nuevas confirmadas no coinciden con las añadidas.");
  }
  for (const [id, esperado] of conservados) {
    const previo = previos.get(id);
    const actual = confirmados.get(id);
    if (!previo || !actual || huellaEdicion([actual]) !== huellaEdicion([esperado])) {
      throw new Error("No coincide una de las líneas conservadas.");
    }
    if (idTexto(previo.producto.id) !== idTexto(actual.producto.id) || previo.precio !== actual.precio) {
      throw new Error("Cambió el producto o precio histórico del detalle.");
    }
  }
  for (const id of previos.keys()) {
    if (!conservados.has(id) && confirmados.has(id)) {
      throw new Error("No se confirmó el retiro de una línea.");
    }
  }

  // Si se aumentó la cantidad, imprimir solo la diferencia positiva.
  // Una reducción o un cambio de comentario no crea una comanda adicional.
  return despues.flatMap((actual) => {
    const anterior = previos.get(idTexto(actual.original.id));
    const cantidad = anterior ? actual.cantidad - anterior.cantidad : actual.cantidad;
    return cantidad > 0 ? [{ ...actual, cantidad }] : [];
  });
}

function crearTicketAdicional(antes, confirmado, borrador, sesion) {
  const adicionales = detalleAdicionalConfirmado(antes.detalles, confirmado.detalles, borrador);
  if (!adicionales.length) return null;
  // Se muestran únicamente importes brutos de lo añadido; no el total ni
  // los descuentos de toda la cuenta, que se reservan para la precuenta.
  const subtotal = calcularOrden(adicionales, 0).subtotal;
  return {
    modo: "adicional", referencia: referenciaTicket(confirmado.orden),
    fecha: new Date().toISOString(),
    orden: {
      ...confirmado.orden,
      agenc: confirmado.orden.agenc || sesion.agencia,
      usuario: sesion.usuario,
      detalle: serializarDetalleEdicion(adicionales),
      subtotal, descuento: 0, impuesto: 0, total: subtotal, nota: "",
    },
  };
}

export function crearTicketExistente(snapshot, sesion, modo = "consulta") {
  // Solo datos registrados; nunca imprimir un borrador como orden guardada.
  const orden = snapshot.orden;
  const descuento = descuentoEdicion(orden);
  const total = numero(orden.total);
  if (!Number.isFinite(total) || total < 0) throw new Error("El backend no devolvió el total registrado.");
  const calculado = calcularOrden(snapshot.detalles, descuento ?? 0);
  const subtotal = numero(orden.subtotal);
  const impuesto = numero(orden.impuesto);
  return {
    modo, referencia: referenciaTicket(orden), fecha: new Date().toISOString(),
    orden: {
      ...orden,
      agenc: orden.agenc || sesion.agencia,
      // No atribuir la orden a otro usuario si no se conoce el creador.
      usuario: orden.usuario || {},
      detalle: serializarDetalleEdicion(snapshot.detalles),
      subtotal: Number.isFinite(subtotal) && subtotal >= 0 ? subtotal : calculado.subtotal,
      descuento: descuento ?? 0, impuesto: Number.isFinite(impuesto) ? impuesto : 0,
      total,
    },
    descuentoDesconocido: descuento == null,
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
  const seleccion = actual ? idTexto(actual.id) : "";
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
      } catch (e) { setError(errorTexto(e)); }
    }).finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [agenciaId, reload]);

  const filtrados = useMemo(() => items.filter((m) =>
    (tipo === "TODOS" || tipoProceso(m.proceso) === tipo) &&
    normalizar(m.proceso.nombre).includes(normalizar(q))), [items, tipo, q]);
  const plano = useMemo(() => geometriaPlano(filtrados), [filtrados]);
  const vistaReal = plano.solapado ? "lista" : vista;
  // Un toque selecciona el objeto de la lista de disponibles y cierra el modal.
  // No se modifica la disponibilidad del servidor hasta guardar la nueva orden.
  function seleccionarDirecto(item) {
    if (cargando || error || !item.disponible) return;
    onSelect(item.original);
  }
  const disponibles = items.filter((m) => m.disponible).length;
  const ocupadas = items.filter((m) => m.ocupado).length;
  const noDisponibles = items.length - disponibles - ocupadas;
  return (
    <Modal title="Seleccionar mesa o servicio" subtitle="Toca una mesa o servicio disponible para seleccionarlo" onClose={onClose} wide>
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
      <div>
        <section className={panel + " overflow-hidden bg-slate-50"}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-3">
            <h3 className="font-bold text-slate-800">Plano del local</h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-teal-600" /> {disponibles} disponibles</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-rose-500" /> {ocupadas} ocupadas</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-400" /> {noDisponibles} no disponibles</span>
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
                    <TarjetaProceso item={m} plano seleccionado={m.disponible && idTexto(m.proceso.id) === seleccion} onClick={() => seleccionarDirecto(m)} />
                  </div>)}
                </div>
              </div>
              <div className={(vistaReal === "lista" ? "grid" : "grid sm:hidden") + " max-h-[53vh] grid-cols-2 gap-2 overflow-auto p-3 sm:grid-cols-3 xl:grid-cols-5"}>
                {filtrados.map((m) => <TarjetaProceso key={m.proceso.id} item={m} seleccionado={m.disponible && idTexto(m.proceso.id) === seleccion} onClick={() => seleccionarDirecto(m)} />)}
              </div>
            </>
          ) : <Vacio Icon={FaTable} title={error ? "No se pudo cargar la disponibilidad" : "No hay mesas o servicios"} detail={q ? "Prueba con otra búsqueda." : "Actualiza para consultar nuevamente."} />}
        </section>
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
  const adicional = ticket.modo === "adicional";
  const precuenta = ticket.modo === "precuenta" || ticket.modo === "consulta";
  const titulo = adicional ? "COMANDA ADICIONAL" : precuenta ? "PRECUENTA" : "ORDEN DE SERVICIO";
  const impuesto = Number(orden.impuesto) || 0;
  // El listado no siempre informa descuento/impuesto; no inventar su tipo.
  // El importe registrado de la orden es la fuente del total de la precuenta.
  const ajuste = Math.round((Number(orden.total) - (subtotal - valorDescuento + impuesto)) * 100) / 100;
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
        <h2>${titulo}</h2>
        ${ticket.referencia ? `<p>Orden: ${e(ticket.referencia)}</p>` : ""}
      </header>
      ${info(precuenta || adicional ? "Impresión" : "Fecha", fecha)}
      ${info("Mesa / servicio", orden.mesa?.nombre)}
      ${info("Cliente", cliente)}
      ${info("Identificación", orden.cliente?.cedula)}
      ${info("Atendió", usuario)}
      <hr class="linea">
      <div class="fila"><b>Cant. × precio</b><b>Importe</b></div>
      ${items}
      <hr class="linea">
      <section class="totales">
        ${adicional ? "" : `<div class="fila"><span>Subtotal</span><strong>${e(formatMoney(subtotal))}</strong></div>`}
        ${!adicional && !ticket.descuentoDesconocido && descuento > 0 ? `<div class="fila"><span>Descuento (${e(descuento)}%)</span><strong>-${e(formatMoney(valorDescuento))}</strong></div>` : ""}
        ${!adicional && impuesto > 0 ? `<div class="fila"><span>Impuestos</span><strong>${e(formatMoney(impuesto))}</strong></div>` : ""}
        ${precuenta && Math.abs(ajuste) >= 0.01 ? `<div class="fila"><span>Ajuste registrado</span><strong>${e(formatMoney(ajuste))}</strong></div>` : ""}
        <div class="fila total"><span>${adicional ? "IMPORTE AGREGADO" : precuenta ? "TOTAL ORDEN" : "TOTAL"}</span><strong>${e(formatMoney(orden.total))}</strong></div>
        ${adicional ? '<p class="pie">Únicamente cantidades añadidas. No incluye descuentos de la orden.</p>' : ""}
      </section>
      ${orden.nota ? `<p class="comentario"><b>Nota:</b> ${e(orden.nota)}</p>` : ""}
      <hr class="linea"><footer class="centro pie">
        <p>${adicional ? "Comanda interna de productos adicionales." : precuenta ? "Precuenta para revisión del cliente." : "Comprobante interno de la orden."}</p><p>No es factura ni constancia de pago.</p>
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

export function TicketGuardado({ ticket, onClose, onVerOrdenes }) {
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

  const consulta = ticket.modo === "consulta" || ticket.modo === "precuenta";
  const actualizada = ticket.modo === "adicional";
  const titulo = consulta ? "Precuenta" : actualizada ? "Comanda adicional" : "Orden guardada";
  return <Modal title={titulo} subtitle={consulta ? "Detalle completo registrado" : actualizada ? "Solo productos y cantidades agregados" : "Ticket de la orden de servicio"} onClose={onClose}>
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm font-semibold text-teal-800">
        <FaCheckCircle className="shrink-0" /> {consulta ? "Precuenta de la orden registrada; no incluye cambios sin guardar" : actualizada ? "Orden actualizada. Solo se imprimirán las cantidades añadidas" : "La orden fue registrada correctamente"}{ticket.referencia ? " · N.º " + ticket.referencia : ""}.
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
        <button type="button" className={btn} onClick={onClose}><FaArrowLeft /> {ticket.modo === "precuenta" ? "Cerrar precuenta" : consulta ? "Volver a la orden" : actualizada ? "Volver al listado" : "Menú principal"}</button>
        {!consulta && !actualizada && onVerOrdenes && <button type="button" className={btn} onClick={onVerOrdenes}><FaClipboardList /> Ver órdenes</button>}
        <button type="button" className={primary} onClick={imprimir}><FaPrint /> {consulta ? "Imprimir precuenta" : actualizada ? "Imprimir adicional" : "Imprimir ticket"}</button>
      </div>
    </div>
  </Modal>;
}

// Tarjetas compactas: una sola acción por dato en una orden nueva.
// En edición, mesa y cliente se mantienen como información de solo lectura.
function DatoOrden({ Icon, label, valor, editable, disabled, onClick }) {
  const contenido = <>
    <Icon aria-hidden="true" className="shrink-0 text-base text-teal-700" />
    <span className="min-w-0 flex-1">
      <span className="block text-[11px] font-semibold text-slate-500">{label}</span>
      <span className="block break-words text-sm font-bold text-slate-800">{valor || "Por seleccionar"}</span>
    </span>
  </>;
  const estilo = "flex min-h-[60px] min-w-0 items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left";
  if (!editable) return <div className={estilo}>{contenido}</div>;
  return <button type="button" disabled={disabled} onClick={onClick} aria-label={label + ": " + (valor || "Por seleccionar") + ". Seleccionar"}
    className={estilo + " hover:border-teal-400 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-50"}>
    {contenido}<FaChevronRight aria-hidden="true" className="shrink-0 text-xs text-slate-400" />
  </button>;
}

// 7. PANTALLA PRINCIPAL DE ÓRDENES
function ModuloOrden({ sesion, snapshot = null, onRecargarEdicion }) {
  const navigate = useNavigate();
  const modoEdicion = !!snapshot;
  const rutaSalida = modoEdicion ? "/ordenesServicio" : "/dashboard";
  const descuentoGuardado = descuentoEdicion(snapshot?.orden);
  const [edicionIncierta, setEdicionIncierta] = useState(false);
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
  const [cliente, setCliente] = useState(() => snapshot?.orden.cliente ?? null);
  const [mesa, setMesa] = useState(() => snapshot?.orden.mesa ?? null);
  const [detalles, setDetalles] = useState(() => snapshot?.detalles ?? []);
  const [descuento, setDescuento] = useState(() => descuentoGuardado ?? 0);
  const [nota, setNota] = useState(() => texto(snapshot?.orden.nota));
  const [modal, setModal] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [ticket, setTicket] = useState(null);
  const registroGuardadoRef = useRef(false);
  const bloqueado = guardando || !!ticket || edicionIncierta;
  const hayCambios = modoEdicion && huellaEdicion(detalles) !== huellaEdicion(snapshot.detalles);
  const errorModoAgregar = useMemo(() => {
    if (!modoEdicion || MODO_ACTUALIZACION !== "agregar" || !hayCambios) return "";
    try { verificarSoloAgregar(snapshot, detalles); return ""; }
    catch (e) { return errorTexto(e); }
  }, [modoEdicion, snapshot, detalles, hayCambios]);
  const puedeGuardar = !bloqueado && detalles.length > 0 &&
    (!modoEdicion || (hayCambios && !errorModoAgregar));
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
    if (guardandoRef.current || registroGuardadoRef.current || edicionIncierta || cargandoProductos) return;
    const precio = numero(p.precio);
    if (!Number.isFinite(precio) || precio < 0) { aviso("Precio incorrecto", "El producto no dispone de un precio válido."); return; }
    const uid = "nuevo-" + (++secuencia.current);
    // Se conserva una línea por toque, igual al Angular (permite comentarios distintos).
    setDetalles((prev) => [...prev, { uid, producto: p, precio, cantidad: 1, comentario: "" }]);
  }
  function cambiarCantidad(uid, delta) {
    if (guardandoRef.current || registroGuardadoRef.current || edicionIncierta) return;
    setDetalles((prev) => prev.flatMap((d) => d.uid !== uid || (modoEdicion && detalleProtegido(d)) ? [d] :
      d.cantidad + delta < 1 ? (modoEdicion ? [d] : []) : [{ ...d, cantidad: d.cantidad + delta }]));
  }
  async function quitarDetalle(d) {
    if (bloqueado || guardandoRef.current || registroGuardadoRef.current) return;
    if (modoEdicion && detalleProtegido(d)) return;
    if (modoEdicion && d.original) {
      const r = await Swal.fire({ title: "¿Quitar producto registrado?",
        text: d.producto.nombre + ". El retiro quedará en el borrador hasta guardar los cambios.",
        icon: "question", showCancelButton: true, confirmButtonText: "Quitar", cancelButtonText: "Cancelar" });
      if (!r.isConfirmed || guardandoRef.current || registroGuardadoRef.current) return;
    }
    setDetalles((prev) => prev.filter((x) => x.uid !== d.uid));
  }
  async function recargarEdicion() {
    if (guardandoRef.current) return;
    if (hayCambios && !edicionIncierta) {
      const r = await Swal.fire({ title: "¿Recargar orden?", text: "Se descartarán los cambios locales.",
        icon: "question", showCancelButton: true, confirmButtonText: "Recargar", cancelButtonText: "Cancelar" });
      if (!r.isConfirmed) return;
    }
    onRecargarEdicion?.();
  }
  async function imprimirRegistrada() {
    if (!modoEdicion || guardandoRef.current || edicionIncierta) return;
    guardandoRef.current = true; setGuardando(true);
    try {
      // Volver a consultar antes de reimprimir para no usar un registro viejo.
      const vigente = await cargarOrdenAbierta(sesion.agenciaId, snapshot.orden.id);
      if (revisionDetalle(vigente.detalles) !== revisionDetalle(snapshot.detalles) ||
          huellaCabecera(vigente.orden) !== huellaCabecera(snapshot.orden)) {
        setEdicionIncierta(true);
        await aviso("Orden modificada", "Recarga la orden antes de imprimir o continuar editando.");
        return;
      }
      setTicket(crearTicketExistente(vigente, sesion, "consulta"));
    } catch (e) { await alertaError("No se pudo consultar el ticket registrado", e); }
    finally { guardandoRef.current = false; setGuardando(false); }
  }
  function seleccionarMesa(p) {
    setMesa(p); setModal(null);
    // Al elegir el proceso, Angular vuelve a consultar las categorías.
    setRecargarCategorias((n) => n + 1);
  }
  function cerrarModal() { if (!guardandoRef.current) setModal(null); }

  async function salir() {
    if (guardandoRef.current || registroGuardadoRef.current) return;
    const pendientes = modoEdicion ? hayCambios && !edicionIncierta : detalles.length || cliente || mesa || nota || descuento;
    if (pendientes) {
      const r = await Swal.fire({ title: "¿Salir de la orden?", text: "Se perderán los cambios que no has guardado.", icon: "question", showCancelButton: true, confirmButtonText: "Salir", cancelButtonText: "Continuar" });
      if (!r.isConfirmed) return;
    }
    navigate(rutaSalida);
  }

  async function guardarCambios() {
    if (!modoEdicion || !puedeGuardar ||
        guardandoRef.current || registroGuardadoRef.current) return;
    guardandoRef.current = true; setGuardando(true);
    let envio = false;
    try {
      const r = await Swal.fire({ title: MODO_ACTUALIZACION === "agregar" ? "¿Agregar productos a esta orden?" : "¿Actualizar la orden registrada?",
        text: MODO_ACTUALIZACION === "agregar" ? "Se registrarán solo los productos nuevos, conservando las líneas anteriores." : "Se aplicará el nuevo detalle sin generar una segunda orden.",
        icon: "question", showCancelButton: true, confirmButtonText: "Guardar cambios", cancelButtonText: "Cancelar" });
      if (!r.isConfirmed) return;
      const vigente = await cargarOrdenAbierta(sesion.agenciaId, snapshot.orden.id);
      if (revisionDetalle(vigente.detalles) !== revisionDetalle(snapshot.detalles) ||
          huellaCabecera(vigente.orden) !== huellaCabecera(snapshot.orden)) {
        setEdicionIncierta(true);
        await aviso("Orden modificada en otro terminal", "Recarga la orden antes de continuar.");
        return;
      }
      if (MODO_ACTUALIZACION === "agregar") verificarSoloAgregar(vigente, detalles);
      envio = true;
      const respuesta = await actualizarDetalleExistente(vigente, detalles);
      // Consulta posterior: verificar la escritura y los totales que calculó
      // el backend, en lugar de emitir un ticket de un borrador.
      const confirma = await verificarActualizacionGuardada(sesion.agenciaId, snapshot.orden.id, detalles, descuentoGuardado, respuesta);
      if (!confirma) {
        setEdicionIncierta(true);
        await aviso("La respuesta no coincide", "Recarga y verifica el detalle antes de hacer otra modificación.");
        return;
      }
      registroGuardadoRef.current = true;
      try {
        const adicional = crearTicketAdicional(vigente, confirma, detalles, sesion);
        if (adicional) {
          setTicket(adicional);
        } else {
          await Swal.fire("Orden actualizada", "No hay cantidades agregadas. No se generará una comanda adicional.", "success");
          navigate("/ordenesServicio");
        }
      } catch (e) {
        await Swal.fire("Orden actualizada", "Se verificaron los productos, pero no fue posible crear el ticket. " + errorTexto(e), "warning");
        navigate("/ordenesServicio");
      }
      setModal(null);
    } catch (err) {
      if (envio) {
        setEdicionIncierta(true);
        await aviso("No se pudo confirmar la actualización", errorTexto(err) + ". Recarga el detalle para evitar duplicaciones.");
      } else await alertaError("No se pudo verificar la orden", err);
    } finally { guardandoRef.current = false; setGuardando(false); }
  }

  async function guardarOrden() {
    if (modoEdicion) { await guardarCambios(); return; }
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
        <div className="flex flex-wrap items-center gap-3"><span className="flex items-center gap-2 text-sm font-bold uppercase"><FaClipboardList /> {modoEdicion ? "Editar orden #" + (referenciaTicket(snapshot.orden) || snapshot.orden.id) : "Nueva orden de servicio"}</span><span className="flex items-center gap-2 text-xs capitalize text-slate-300 sm:text-sm"><FaCalendarAlt /> {fechaHoy()}</span></div>
        <div className="flex flex-wrap items-center gap-2">
        {!modoEdicion && <button type="button" onClick={salir} disabled={guardando || !!ticket}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-40"><FaArrowLeft /> Menú principal</button>}
        <button type="button" onClick={async () => {
          if (modoEdicion) { await salir(); return; }
          if (detalles.length || mesa || cliente || nota || descuento) {
            const r = await Swal.fire({ title: "¿Ver órdenes abiertas?", text: "La nueva orden en preparación no quedará guardada.", icon: "question", showCancelButton: true, confirmButtonText: "Ir al listado", cancelButtonText: "Cancelar" });
            if (!r.isConfirmed) return;
          }
          navigate("/ordenesServicio");
        }} disabled={guardando || !!ticket} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-40"><FaListUl /> {modoEdicion ? "Volver a órdenes" : "Órdenes abiertas"}</button>
        </div>
      </header>

      {modoEdicion && <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 px-3 pt-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-800">Orden registrada</p>
          <p className="text-xs text-slate-500">{hayCambios ? "Cambios locales sin guardar" : "Detalle actual de la orden"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} disabled={guardando || !!ticket} onClick={recargarEdicion}><FaSyncAlt /> Recargar orden</button>
          <button type="button" className={btn} disabled={bloqueado} onClick={imprimirRegistrada}><FaPrint /> Precuenta</button>
          {hayCambios && <button type="button" className={btn} disabled={bloqueado} onClick={() => setDetalles(snapshot.detalles)}>Restablecer</button>}
        </div>
        {MODO_ACTUALIZACION === "agregar" && <p role="status" className="w-full rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"><FaPlus className="mr-2 inline" /> Modo de ampliación: puedes agregar productos nuevos. Las líneas registradas se conservan intactas.</p>}
        {errorModoAgregar && <div className="w-full"><ErrorBanner text={errorModoAgregar} /></div>}
        {edicionIncierta && <div className="w-full"><ErrorBanner text="El estado de la orden debe verificarse. Usa Recargar orden antes de continuar." /></div>}
      </div>}
      <main className="mx-auto grid min-w-0 max-w-[1920px] grid-cols-1 gap-3 p-2 md:grid-cols-[minmax(300px,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(350px,500px)_minmax(210px,290px)_minmax(0,1fr)] sm:p-3">
        {/* COLUMNA IZQUIERDA: acciones y detalle del pedido. */}
        <aside className={panel + " order-1 overflow-hidden md:row-span-2 xl:row-span-1"}>
          <div className="space-y-3 border-b border-slate-200 p-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <DatoOrden Icon={FaTable} label="Mesa / servicio" valor={mesa?.nombre} editable={!modoEdicion} disabled={bloqueado} onClick={() => setModal({ tipo: "mesa" })} />
              <DatoOrden Icon={FaUser} label="Cliente" valor={cliente ? (texto(cliente.nombre) + " " + texto(cliente.apellido)).trim() : ""} editable={!modoEdicion} disabled={bloqueado} onClick={() => setModal({ tipo: "cliente" })} />
            </div>
            {!modoEdicion && <div className="flex flex-wrap items-center gap-2"><button type="button" className={btn} disabled={bloqueado} onClick={() => setModal({ tipo: "notaOrden" })}><FaCommentAlt /> Nota</button><button type="button" className={btn} disabled={bloqueado} onClick={() => setModal({ tipo: "descuento" })}><FaPercentage /> Descuento</button></div>}
            {nota && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Nota: {nota}</p>}
          </div>
          <div className="max-h-[50vh] overflow-auto">
            {detalles.length ? (
              <table className="min-w-[420px] w-full text-xs">
                <thead className="sticky top-0 bg-[#142234]"><tr><th className={th}>Descripción</th><th className={th + " text-center"}>Cantidad</th><th className={th + " text-right"}>Precio</th><th className={th + " text-right"}>Total</th><th className={th}>Acciones</th></tr></thead>
                <tbody className="divide-y divide-slate-200">{detalles.map((d) => (
                  <tr key={d.uid} className="hover:bg-slate-50">
                    <td className="min-w-[115px] px-2 py-3"><span className="font-bold text-slate-800">{d.producto.nombre}</span>{modoEdicion && <span className={"ml-1 rounded px-1 py-0.5 text-[9px] font-semibold " + (d.original ? "bg-slate-100 text-slate-500" : "bg-teal-50 text-teal-700")}>{d.original ? (estadoBooleano(d.original.procesado) === true ? "Procesado" : "Registrado") : "Nuevo"}</span>}{d.comentario && <p className="mt-1 break-words text-[10px] text-teal-700">{d.comentario}</p>}</td>
                    <td className="p-2"><div className="flex items-center justify-center gap-1"><button type="button" aria-label="Restar cantidad" disabled={bloqueado || (modoEdicion && (d.cantidad <= 1 || detalleProtegido(d)))} className="flex h-7 w-7 items-center justify-center rounded bg-slate-100 text-slate-600" onClick={() => cambiarCantidad(d.uid, -1)}><FaMinus /></button><strong>{d.cantidad}</strong><button type="button" aria-label="Sumar cantidad" disabled={bloqueado || (modoEdicion && detalleProtegido(d))} className="flex h-7 w-7 items-center justify-center rounded bg-teal-50 text-teal-700" onClick={() => cambiarCantidad(d.uid, 1)}><FaPlus /></button></div></td>
                    <td className="whitespace-nowrap p-2 text-right">{formatMoney(d.precio)}</td><td className="whitespace-nowrap p-2 text-right font-bold">{formatMoney(d.precio * d.cantidad)}</td>
                    <td className="p-2"><div className="flex gap-1"><IconBtn Icon={FaCommentAlt} title={modoEdicion && detalleProtegido(d) ? "Línea registrada protegida" : "Nota de producto"} disabled={bloqueado || (modoEdicion && detalleProtegido(d))} color="yellow" onClick={() => setModal({ tipo: "notaDetalle", uid: d.uid })} /><IconBtn Icon={FaTrash} color="red" disabled={bloqueado || (modoEdicion && detalleProtegido(d))} title="Eliminar línea" onClick={() => quitarDetalle(d)} /></div></td>
                  </tr>
                ))}</tbody>
              </table>
            ) : <Vacio title="Orden sin productos" detail="Selecciona una categoría y toca los productos para añadirlos." />}
          </div>
          <div className="space-y-2 border-t border-slate-200 bg-slate-50 p-4">
            <div className="flex justify-between text-sm text-slate-600"><span>Subtotal</span><strong>{formatMoney(totales.subtotal)}</strong></div>
            <div className="flex justify-between text-sm text-slate-600"><span>{modoEdicion && descuentoGuardado == null ? "Descuento no informado" : "Descuento (" + descuento + "%)"}</span><strong>{modoEdicion && descuentoGuardado == null ? "—" : "-" + formatMoney(totales.totaldescuento)}</strong></div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-3"><span className="font-bold">{modoEdicion ? "TOTAL ESTIMADO" : "TOTAL"}</span><strong className="text-2xl tabular-nums text-teal-700">{formatMoney(totales.total)}</strong></div>
            <button type="button" className={primary + " w-full"} disabled={!puedeGuardar} onClick={guardarOrden}><FaSave /> {guardando ? "Procesando..." : ticket ? "Orden registrada" : modoEdicion ? (MODO_ACTUALIZACION === "agregar" ? "Guardar productos nuevos" : "Guardar cambios") : "Guardar orden"}</button>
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
      {ticket && <TicketGuardado ticket={ticket}
        onClose={() => ticket.modo === "consulta" ? setTicket(null) : navigate(rutaSalida)}
        onVerOrdenes={() => navigate("/ordenesServicio")} />}
      {modal?.tipo === "mesa" && <SelectorMesas agenciaId={sesion.agenciaId} actual={mesa} onSelect={seleccionarMesa} onClose={cerrarModal} />}
      {modal?.tipo === "cliente" && <SelectorCliente agenciaId={sesion.agenciaId} onSelect={(c) => { setCliente(c); setModal(null); }} onClose={cerrarModal} />}
      {modal?.tipo === "notaOrden" && <EditorNota titulo="Nota de la orden" inicial={nota} agenciaId={sesion.agenciaId} onClose={cerrarModal} onSave={(t) => { setNota(normalizar(t)); setModal(null); }} />}
      {modal?.tipo === "notaDetalle" && <EditorNota titulo="Comentario del producto" inicial={detalles.find((d) => d.uid === modal.uid)?.comentario} agenciaId={sesion.agenciaId} rapidas onClose={cerrarModal} onSave={(t) => { setDetalles((prev) => prev.map((d) => d.uid === modal.uid ? { ...d, comentario: t } : d)); setModal(null); }} />}
      {modal?.tipo === "descuento" && <EditorDescuento inicial={descuento} onClose={cerrarModal} onSave={(n) => { setDescuento(n); setModal(null); }} />}
    </div>
  );
}

// 8. COMPONENTE PARA EL ROUTER
// /newOrden = creación. /editarOrden/:id = misma pantalla con datos cargados.
function CargarEdicion({ sesion, id }) {
  const navigate = useNavigate();
  const [estado, setEstado] = useState({ cargando: true, error: "", snapshot: null });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let vigente = true;
    setEstado({ cargando: true, error: "", snapshot: null });
    cargarOrdenAbierta(sesion.agenciaId, id).then((snapshot) => {
      if (vigente) setEstado({ cargando: false, error: "", snapshot });
    }).catch((err) => {
      if (vigente) setEstado({ cargando: false, error: errorTexto(err), snapshot: null });
    });
    return () => { vigente = false; };
  }, [sesion.agenciaId, id, reload]);

  if (estado.snapshot) return <ModuloOrden
    key={id + "-" + reload} sesion={sesion} snapshot={estado.snapshot}
    onRecargarEdicion={() => { setEstado({ cargando: true, error: "", snapshot: null }); setReload((n) => n + 1); }} />;

  return <div className="min-h-screen bg-slate-100 p-4">
    <div className={panel + " mx-auto max-w-2xl p-4"}>
      <button type="button" className={btn} onClick={() => navigate("/ordenesServicio")}><FaArrowLeft /> Volver a órdenes</button>
      {estado.cargando ? <Carga text="Cargando orden registrada..." /> : <div className="mt-3"><ErrorBanner text={estado.error || "No se pudo abrir la orden."} retry={() => setReload((n) => n + 1)} /></div>}
    </div>
  </div>;
}

function NewOrden() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [sesion] = useState(leerSesion);
  if (!sesion) return <div className="m-4 rounded-xl border bg-white p-5 text-center">
    <Vacio title="Sesión no disponible" detail="Inicia sesión para registrar órdenes de servicio." />
    <button type="button" className={primary} onClick={() => navigate("/login")}>Iniciar sesión</button>
  </div>;
  return id ? <CargarEdicion key={sesion.agenciaId + "-" + id} sesion={sesion} id={id} /> :
    <ModuloOrden key={sesion.agenciaId + "-nueva"} sesion={sesion} />;
}
export default NewOrden;
