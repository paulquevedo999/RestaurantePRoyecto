// =====================================================================
// QSoft | REPORTES DE FACTURACIÓN ELECTRÓNICA | React + JavaScript
// src/pages/reportes/ReportesFacturacion.js
// Migrado de reporte.component.html + reporte.component.ts de Angular.
// El componente reutiliza el Axios autenticado, los servicios, el Spinner,
// SweetAlert2, React Icons y el diseño panorámico del módulo de facturación.
// Para exportar Excel se requiere: npm install xlsx (si aún no está instalado).
// =====================================================================
import React, { useEffect, useMemo, useRef, useState, useId } from "react";
import { createPortal } from "react-dom";
import { jwtDecode } from "jwt-decode";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import Spinner from "../../componets/Spinner.js";
import { serviceFactura } from "../../services/ServiceFactura";
import { serviceCliente } from "../../services/ServiceCliente";
import { serviceGuiaRemision } from "../../services/ServiceGuiaRemision";
import {
  FaFileInvoiceDollar, FaArrowLeft, FaSearch, FaFileExcel, FaFilePdf,
  FaEnvelope, FaListAlt, FaTruckMoving, FaTimes, FaReceipt, FaCalendarAlt,
  FaDownload, FaMinusCircle, FaFilter, FaExclamationTriangle,
} from "react-icons/fa";

// =====================================================================
// 1. ESTILOS Y FUNCIONES AUXILIARES
// =====================================================================
const input = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100";
const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const panel = "min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4";
const tarifas = [0, 12, 13, 14, 15];
const zonaHoraria = "America/Guayaquil";
const moneda = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });
const formatoFecha = new Intl.DateTimeFormat("es-EC", {
  dateStyle: "short", timeStyle: "short", timeZone: zonaHoraria,
});
const estilos = `
  .qsoft-reportes { background:#f5f7f9; min-height:100vh; }
  .qsoft-reportes-nav {
    display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between;
    gap:12px; padding:13px 20px; background:#142234; color:#f8fafc;
  }
  .qsoft-reporte-filtros {display:grid;grid-template-columns:minmax(0,1fr);gap:12px;}
  .qsoft-tipo-reporte {display:flex;flex-wrap:wrap;gap:4px;border-radius:9px;background:#f1f5f9;padding:4px;}
  .qsoft-tipo-reporte button {flex:1;min-height:41px;border-radius:7px;padding:7px 12px;font-size:13px;font-weight:600;}
  .qsoft-tipo-reporte button[aria-pressed="true"] {background:#0f766e;color:#fff;}
  .qsoft-tipo-reporte button.qsoft-tipo-anulada[aria-pressed="true"] {background:#b91c1c;color:#fff;}
  .qsoft-reporte-acciones {display:flex;flex-wrap:wrap;gap:5px;align-items:center;justify-content:flex-end;}
  .qsoft-reporte-accion {
    width:36px;height:36px;display:inline-flex;align-items:center;justify-content:center;
    border-radius:7px;border:1px solid transparent; flex-shrink:0;
  }
  .qsoft-reporte-accion:hover:not(:disabled) {filter:brightness(.93);}
  .qsoft-reporte-accion:focus-visible {outline:2px solid #0f766e;outline-offset:2px;}
  .qsoft-reporte-accion:disabled {opacity:.35;cursor:not-allowed;}
  .qsoft-reporte-table {width:100%;border-collapse:collapse;color:#334155;}
  .qsoft-reporte-table th {
    background:#142234;color:#f8fafc;text-align:left;font-weight:600;font-size:12px;
    padding:11px 10px;white-space:nowrap;
  }
  .qsoft-reporte-table td {border-bottom:1px solid #e2e8f0;padding:10px;vertical-align:middle;font-size:13px;}
  .qsoft-reporte-table tbody tr:nth-child(even) {background:#f8fafc;}
  .qsoft-reporte-table tbody tr:hover {background:#eef5f4;}
  .qsoft-reporte-clave {max-width:165px;overflow-wrap:anywhere;font-size:11px;line-height:1.4;font-family:monospace;}
  .qsoft-reporte-modal {
    position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;
    background:rgb(15 23 42 / 58%);padding:12px;
  }
  .qsoft-reporte-dialog {
    width:min(94vw,1320px);max-height:90vh;max-height:90dvh;display:flex;flex-direction:column;
    overflow:hidden;min-height:0;border-radius:14px;background:white;
    box-shadow:0 18px 55px rgb(15 23 42 / 30%);
  }
  .qsoft-reporte-dialog-cuerpo {min-height:0;overflow:auto;overscroll-behavior:contain;padding:16px;}
  .qsoft-reporte-detalle {display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:start;}
  .qsoft-reporte-detalle-tabla {background:#f0f2f4;border:1px solid #dce3e8;border-radius:10px;padding:10px;min-width:0;}
  .qsoft-reporte-resumen {background:#fff;border:1px solid #dce3e8;border-radius:10px;overflow:hidden;}
  @media(min-width:640px) {
    .qsoft-reporte-filtros {grid-template-columns:repeat(2,minmax(0,1fr));}
  }
  @media(min-width:1100px) {
    .qsoft-reporte-filtros {grid-template-columns:minmax(180px,1fr) minmax(155px,.8fr) minmax(155px,.8fr) minmax(150px,.8fr) auto;}
    .qsoft-reporte-detalle {grid-template-columns:minmax(0,1fr) minmax(245px,28%);}
  }
  @media(max-width:639px) {
    .qsoft-reportes-nav {padding:12px;}
    .qsoft-reporte-acciones {justify-content:flex-start;}
    .qsoft-reporte-accion {width:42px;height:42px;}
    .qsoft-reporte-modal {padding:8px;}
    .qsoft-reporte-dialog {width:96vw;max-height:92dvh;border-radius:10px;}
    .qsoft-reporte-dialog-cuerpo {padding:12px;}
  }
`;

// Fecha actual del Ecuador continental en formato YYYY-MM-DD, sin moment.
function fechaHoy() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: zonaHoraria, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const p = Object.fromEntries(partes.map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

function fechaValida(fecha) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const d = new Date(`${fecha}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === fecha;
}

// Las fechas sin zona horaria se interpretan como hora del Ecuador continental.
function mostrarFecha(valor) {
  if (!valor) return "—";
  let v = valor;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(v) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(v)) {
    v = v.replace(" ", "T") + "-05:00";
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(valor) : formatoFecha.format(d);
}

// No convertir valores ausentes en cero: evita confundir falta de datos con $0,00.
function importe(valor) {
  if (valor == null || typeof valor === "boolean" || String(valor).trim() === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}
const usd = v => importe(v) === null ? "—" : moneda.format(importe(v));
const texto = v => v == null || String(v).trim() === "" ? "—" : String(v);
const nombreCliente = c => [c?.nombre, c?.apellido].filter(Boolean).join(" ").toUpperCase() || "—";
const errorMsg = e => e?.response?.data?.mensaje || e?.response?.data?.message || e?.message || "Ocurrió un problema.";
const anulada = f => String(f?.facturaestado?.nombre || "").toUpperCase() === "ANULADA";

// Misma extracción de establecimiento/punto/secuencia que el HTML de Angular.
function numeroFactura(f) {
  const clave = String(f?.claveAcceso || "");
  return /^\d{49}$/.test(clave)
    ? `${clave.slice(24,27)}-${clave.slice(27,30)}-${clave.slice(30,39)}`
    : texto(f?.secuencia);
}

// Suma en centavos los totales registrados (no recalcula las facturas históricas).
function sumarTotalFacturas(facturas) {
  let centavos = 0;
  let incompletos = 0;
  for (const f of facturas) {
    const total = importe(f?.facturatotalfinal);
    if (total === null) incompletos++;
    else centavos += Math.round(total * 100);
  }
  return { total: centavos / 100, incompletos };
}

// El servicio de RIDE de Angular retorna { ride: "base64..." }.
// Se convierte en un Blob PDF local: no se aceptan URLs remotas del backend.
function crearPDF(res) {
  if (typeof res?.ride !== "string" || !res.ride.trim()) throw new Error("El servicio no devolvió el RIDE en res.ride.");
  const base64 = res.ride.replace(/^data:application\/pdf;base64,/i, "").replace(/\s/g, "");
  const binario = atob(base64);
  if (!binario.slice(0, 1024).includes("%PDF-")) throw new Error("La respuesta no es un archivo PDF válido.");
  const bytes = Uint8Array.from(binario, c => c.charCodeAt(0));
  return new Blob([bytes], { type: "application/pdf" });
}

function leerUsuario(token) {
  if (!token) return null;
  try {
    const d = jwtDecode(token);
    if (d.usuarioId == null || d.usuarioAgenciaid == null) return null;
    return {
      id: d.usuarioId,
      cedula: d.usuariocedula ?? d.usuarioCedula,
      nombre: d.usuarioname ?? d.usuarioName,
      apellido: d.usuarioapellido ?? d.usuarioApellido,
      email: d.usuarioemail ?? d.usuarioEmail,
      agencia: {
        id: d.usuarioAgenciaid, ruc: d.usuarioAgenciaruc,
        razonSocial: d.usuarioRazonSocial, nombreComercial: d.usuarioNombreComercial,
        direccionMatriz: d.UsuarioAgenciaMatriz, telefono: d.usuarioAgenciatelefono,
        ambiente: d.UsuarioAmbiente, modoR: d.UsuarioAgenciamodoR === true,
        optRemision: d.UsuarioOptRemision === true,
      },
    };
  } catch { return null; }
}

const nuevoFormularioGuia = () => ({
  fi: fechaHoy(), ff: fechaHoy(), partida: "", destino: "", motivo: "", vehiculoguia: "",
});

// El datepicker de Angular enviaba fechas Date; se conserva el formato ISO
// al serializar las fechas de la guía a medianoche del Ecuador continental.
const fechaISO = f => new Date(`${f}T00:00:00-05:00`).toISOString();

function Icono({ icono: Icon, size = 16, className = "" }) {
  return <Icon aria-hidden="true" size={size} className={`shrink-0 ${className}`}/>;
}
function Campo({ etiqueta, children }) {
  const id = useId();
  return <div className="min-w-0">
    <label className="mb-1 block text-xs font-semibold text-slate-600" htmlFor={id}>{etiqueta}</label>
    {React.isValidElement(children) ? React.cloneElement(children, { id, "aria-label": etiqueta }) : children}
  </div>;
}
function Dato({ etiqueta, valor, clase = "" }) {
  return <div className={`min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 ${clase}`}>
    <p className="text-xs font-semibold text-slate-500">{etiqueta}</p>
    <p className="mt-1 break-words text-sm font-semibold text-slate-800">{texto(valor)}</p>
  </div>;
}
function Estado({ valor }) {
  const v = String(valor || "").toUpperCase();
  const estilo = ["AUTORIZADO", "AUTORIZADA", "NORMAL", "EMITIDAS"].includes(v)
    ? "bg-emerald-100 text-emerald-800"
    : ["ANULADA", "NO AUTORIZADO", "RECHAZADO", "NO AUTORIZADA"].includes(v)
      ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800";
  return <span className={`inline-flex max-w-full break-words rounded-md px-2 py-1 text-xs font-semibold ${estilo}`}>{texto(valor)}</span>;
}

// Modal centrado, con cabecera oscura, scroll interno y restauración de foco.
// Escape y el botón Cerrar funcionan sólo cuando no hay una operación pendiente.
function Modal({ titulo, cerrar, bloqueado, children, pie }) {
  const dialog = useRef(null);
  const cierre = useRef(null);
  useEffect(() => {
    const anterior = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cierre.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (anterior?.isConnected) anterior.focus();
    };
  }, []);
  function teclado(e) {
    if (e.key === "Escape" && !bloqueado) { e.preventDefault(); cerrar(); }
    if (e.key !== "Tab") return;
    const items = [...(dialog.current?.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],iframe,[tabindex="0"]') || [])].filter(el => !el.matches(":disabled") && el.getClientRects().length);
    if (!items.length) return;
    if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items[items.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === items[items.length - 1]) { e.preventDefault(); items[0].focus(); }
  }
  return createPortal(
    <div className="qsoft-reporte-modal" onKeyDown={teclado}>
      <section className="qsoft-reporte-dialog" ref={dialog} role="dialog" aria-modal="true" aria-label={titulo}>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 bg-[#142234] px-4 py-3 text-white">
          <h2 className="min-w-0 break-words text-base font-bold">{titulo}</h2>
          <button ref={cierre} type="button" className={btn} disabled={bloqueado} onClick={cerrar}><Icono icono={FaTimes}/> Cerrar</button>
        </header>
        <div className="qsoft-reporte-dialog-cuerpo">{children}</div>
        {pie&&<footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3">{pie}</footer>}
      </section>
    </div>, document.body
  );
}

// =====================================================================
// 2. COMPONENTE PRINCIPAL Y ESTADO
// =====================================================================
export default function ReportesFacturacion({ permitirAnulacion = false }) {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const usuario = useMemo(() => leerUsuario(token), [token]);
  // La key desmonta los datos del usuario anterior si cambia su identidad/agencia.
  return <ReportesModulo key={usuario ? `${usuario.id}:${usuario.agencia.id}` : "sin-sesion"} usuario={usuario} volver={() => navigate("/dashboard")} permitirAnulacion={permitirAnulacion}/>;
}

function ReportesModulo({ usuario, volver, permitirAnulacion }) {
  const agenciaId = usuario?.agencia?.id;
  const puedeGuia = usuario?.agencia?.optRemision === true;
  const [f1, setF1] = useState(fechaHoy);
  const [f2, setF2] = useState(fechaHoy);
  const [factTipo, setFactTipo] = useState(true);
  const [ambiente, setAmbiente] = useState("PRODUCCION");
  const [facturas, setFacturas] = useState([]);
  const [consulta, setConsulta] = useState(null);
  const [modal, setModal] = useState("");
  const [seleccionada, setSeleccionada] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [pdf, setPdf] = useState(null);
  const [vehiculos, setVehiculos] = useState([]);
  const [formGuia, setFormGuia] = useState(nuevoFormularioGuia);
  const [ocupado, setOcupado] = useState("");
  const [dialogoConfirmacion, setDialogoConfirmacion] = useState(false);
  const [guiasInciertas, setGuiasInciertas] = useState({});
  const accionRef = useRef(false);
  const pdfRef = useRef("");
  const montado = useRef(true);
  const totales = useMemo(() => sumarTotalFacturas(facturas), [facturas]);
  const estado = factTipo ? "NORMAL" : "ANULADA";
  const filtrosCambiaron = consulta && (consulta.f1 !== f1 || consulta.f2 !== f2 || consulta.estado !== estado || consulta.ambiente !== ambiente);
  const bloqueado = Boolean(ocupado) || dialogoConfirmacion;
  const habilitado = agenciaId != null && !bloqueado;

  // Limpia el Blob PDF al salir. No deja una URL temporal activa.
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      if (pdfRef.current) URL.revokeObjectURL(pdfRef.current);
      pdfRef.current = "";
    };
  }, []);

  function liberarPdf() {
    if (pdfRef.current) URL.revokeObjectURL(pdfRef.current);
    pdfRef.current = "";
    setPdf(null);
  }
  function cerrarModal() {
    if (accionRef.current) return;
    liberarPdf();
    setModal(""); setSeleccionada(null); setDetalle(null);
  }
  // Usa una referencia sincrónica para impedir clics repetidos en operaciones async.
  async function tarea(mensaje, trabajo) {
    if (accionRef.current || agenciaId == null) return;
    accionRef.current = true; setOcupado(mensaje);
    try { await trabajo(); }
    catch (e) { if (montado.current) await Swal.fire({ icon: "error", title: "No se pudo completar", text: errorMsg(e), heightAuto: false }); }
    finally { accionRef.current = false; if (montado.current) setOcupado(""); }
  }
  async function confirmar(titulo, mensaje, aceptar = "Confirmar") {
    const r = await Swal.fire({
      icon: "question", title: titulo, text: mensaje,
      showCancelButton: true, confirmButtonText: aceptar, cancelButtonText: "Cancelar",
      confirmButtonColor: "#0f766e", cancelButtonColor: "#64748b",
      reverseButtons: true, allowOutsideClick: false, heightAuto: false,
    });
    return r.isConfirmed;
  }

  // ===================================================================
  // 3. FILTROS Y CONSULTA (BuscarxFecha)
  // ===================================================================
  async function cargarReporte(filtros) {
    const res = await serviceFactura.reporteGeneral(filtros.f1, filtros.f2, agenciaId, filtros.estado, filtros.ambiente);
    if (!Array.isArray(res)) throw new Error("El servicio de reportes no devolvió una lista de facturas.");
    if (montado.current) { setFacturas(res); setConsulta(filtros); }
    return res;
  }
  async function buscar(e) {
    e?.preventDefault();
    if (!habilitado) return;
    if (!fechaValida(f1) || !fechaValida(f2) || f1 > f2) {
      await Swal.fire({ icon:"warning", title:"Revise las fechas", text:"La fecha inicial debe ser válida y no posterior a la final.", heightAuto:false });
      return;
    }
    if (!["PRODUCCION","PRUEBAS"].includes(ambiente)) return;
    const filtros = { f1, f2, estado, ambiente };
    await tarea("Consultando comprobantes…", async () => {
      // No se muestran resultados anteriores como si pertenecieran a una nueva consulta.
      setFacturas([]); setConsulta(null);
      await cargarReporte(filtros);
    });
  }

  // ===================================================================
  // 4. DETALLE DE FACTURA Y PDF RIDE
  // ===================================================================
  async function verDetalle(f) {
    if (anulada(f) || f.id == null) return;
    await tarea("Cargando detalle…", async () => {
      const res = await serviceFactura.detallefactura(f.id);
      if (!res || typeof res !== "object" || Array.isArray(res)) throw new Error("No se recibió el detalle de la factura.");
      if (!montado.current) return;
      setSeleccionada(f);
      setDetalle({ ...f, ...res, facturacliente: res.facturacliente || f.facturacliente });
      setModal("detalle");
    });
  }
  async function verPDF(f) {
    if (anulada(f) || f.id == null) return;
    await tarea("Generando RIDE…", async () => {
      const res = await serviceFactura.genararPDFFactura(f.id);
      const blob = crearPDF(res);
      if (!montado.current) return;
      liberarPdf();
      const url = URL.createObjectURL(blob);
      pdfRef.current = url;
      setPdf({ url, nombre: `RIDE-${numeroFactura(f).replace(/[^\w-]/g, "_")}.pdf` });
      setSeleccionada(f); setModal("ride");
    });
  }

  // ===================================================================
  // 5. CORREO ELECTRÓNICO (sin duplicar el envío original)
  // ===================================================================
  function actualizarCorreoLocal(id, email) {
    setFacturas(lista => lista.map(f => String(f.facturacliente?.id) === String(id)
      ? { ...f, facturacliente: { ...f.facturacliente, email } } : f));
  }
  async function enviarCorreo(f) {
    if (accionRef.current || anulada(f) || f.id == null || f.facturacliente?.id == null) return;
    const cliente = f.facturacliente;
    accionRef.current = true; setDialogoConfirmacion(true);
    try {
      // Primero se confirma el destinatario. Ningún POST se ejecuta en preConfirm.
      const r = await Swal.fire({
        title: "Correo a enviar", input: "email",
        inputValue: cliente.email || "", inputPlaceholder: "cliente@ejemplo.com",
        showCancelButton: true, confirmButtonText: "Enviar correo", cancelButtonText: "Cancelar",
        confirmButtonColor: "#0f766e", heightAuto: false,
        inputValidator: value => !String(value || "").trim() ? "Ingrese un correo electrónico." : undefined,
      });
      if (!r.isConfirmed) return;
      const email = String(r.value).trim();
      setDialogoConfirmacion(false); setOcupado("Enviando comprobante…");
      if (email !== String(cliente.email || "").trim()) {
        const cambio = await serviceCliente.editarCorreo(cliente.id, email);
        if (cambio !== "ok") throw new Error("No se confirmó la actualización del correo. No se envió el comprobante.");
        if (montado.current) actualizarCorreoLocal(cliente.id, email);
      }
      // Se ejecuta exactamente una vez, sólo después de confirmar el correo.
      try { await serviceFactura.enviarComprobante(f.id); }
      catch (e) { throw new Error("No se confirmó el envío. Verifique si el correo fue recibido antes de reintentar. " + errorMsg(e)); }
      if (montado.current) await Swal.fire({ icon:"success", title:"Respuesta recibida", text:"La solicitud de envío al correo indicado se completó.", heightAuto:false });
    } catch (e) {
      if (montado.current) await Swal.fire({ icon:"error", title:"No se pudo enviar", text:errorMsg(e), heightAuto:false });
    } finally {
      accionRef.current = false;
      if (montado.current) { setOcupado(""); setDialogoConfirmacion(false); }
    }
  }

  // ===================================================================
  // 6. EXPORTACIÓN REAL A EXCEL (.xlsx)
  // ===================================================================
  async function exportarExcel() {
    if (!facturas.length || !habilitado || filtrosCambiaron) return;
    await tarea("Preparando archivo Excel…", async () => {
      // Se carga sólo al exportar. Instalar xlsx en el proyecto si no existe.
      const mod = await import("xlsx");
      const XLSX = mod.utils ? mod : mod.default;
      if (!XLSX?.utils || typeof XLSX.writeFile !== "function") throw new Error("No se pudo cargar xlsx.");
      const registros = facturas.map(f => ({
        ID: f.id ?? "",
        FECHA_FACTURA: mostrarFecha(f.fecha),
        FACTURA_NUMERO: f.secuencia == null ? numeroFactura(f) : String(f.secuencia),
        CLIENTE: nombreCliente(f.facturacliente),
        IDENTIFICACION: String(f.facturacliente?.cedula ?? ""),
        CLAVE_DE_ACCESO: String(f.claveAcceso ?? ""),
        ESTADO_AUTORIZACION: f.estadoAutorizacion ?? "",
        TIPO_AMBIENTE: f.ambiente ?? "",
        ESTADO_FACTURA: f.facturaestado?.nombre ?? "",
        TOTAL_FINAL: importe(f.facturatotalfinal),
      }));
      // Identificación y clave se mantienen como texto: Excel no redondeará IDs largos.
      const hoja = XLSX.utils.json_to_sheet(registros);
      hoja["!cols"] = [{wch:10},{wch:24},{wch:22},{wch:35},{wch:19},{wch:53},{wch:24},{wch:17},{wch:18},{wch:16}];
      hoja["!autofilter"] = { ref: hoja["!ref"] };
      registros.forEach((_,i) => { const c = hoja["J"+(i+2)]; if (c?.t==="n") c.z = '"$"#,##0.00'; });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, hoja, "REPORTE");
      const empresa = String(usuario.agencia.razonSocial || "QSoft").replace(/[^\p{L}\p{N}_-]+/gu,"_").slice(0,60);
      XLSX.writeFile(wb, `REPORTE_${empresa}_${consulta.f1}_${consulta.f2}_${consulta.estado}_${consulta.ambiente}.xlsx`);
    });
  }

  // ===================================================================
  // 7. GUÍAS DE REMISIÓN (si la agencia tiene permitido este módulo)
  // ===================================================================
  async function nuevaGuia(f) {
    if (!puedeGuia || anulada(f) || f.id == null || guiasInciertas[f.id]) return;
    await tarea("Cargando vehículos y conductores…", async () => {
      const res = await serviceGuiaRemision.getVehiculos(agenciaId);
      if (!Array.isArray(res)) throw new Error("El servicio de vehículos no devolvió una lista válida.");
      if (!montado.current) return;
      setSeleccionada(f); setVehiculos(res); setFormGuia(nuevoFormularioGuia()); setModal("guia");
    });
  }
  const campoGuia = (k,v) => setFormGuia(s => ({...s,[k]:v}));
  async function grabarGuia(e) {
    e.preventDefault();
    if (accionRef.current || !puedeGuia || !seleccionada || anulada(seleccionada) || guiasInciertas[seleccionada.id]) return;
    const vehiculo = vehiculos.find(v => String(v.id) === formGuia.vehiculoguia);
    if (!fechaValida(formGuia.fi) || !fechaValida(formGuia.ff) || formGuia.fi > formGuia.ff || !vehiculo ||
        !formGuia.partida.trim() || !formGuia.destino.trim() || !formGuia.motivo.trim()) {
      await Swal.fire({icon:"warning",title:"Datos incompletos",text:"Revise las fechas, el conductor, la partida, el destino y el motivo.",heightAuto:false});
      return;
    }
    const idFactura = seleccionada.id;
    accionRef.current = true; setDialogoConfirmacion(true);
    let envioIniciado = false;
    try {
      if (!(await confirmar("Generar guía de remisión", "¿Desea generar una nueva guía para la factura " + numeroFactura(seleccionada) + "?", "Sí, generar"))) return;
      setDialogoConfirmacion(false); setOcupado("Generando guía de remisión…");
      // Mismos campos del FormGroup Angular; el ID del vehículo se conserva
      // como valor seleccionado, y la URL recibe el ID del vehículo de la lista.
      const data = {
        id:0, fi:fechaISO(formGuia.fi), ff:fechaISO(formGuia.ff),
        partida:formGuia.partida.trim().toUpperCase(),
        destino:formGuia.destino.trim().toUpperCase(),
        motivo:formGuia.motivo.trim().toUpperCase(),
        guiausuario:usuario, agenciaguia:usuario.agencia, vehiculoguia:formGuia.vehiculoguia,
      };
      envioIniciado = true;
      const res = await serviceGuiaRemision.generarGuiadeRemision(idFactura,vehiculo.id,agenciaId,data);
      if (!montado.current) return;
      setModal(""); setSeleccionada(null); setFormGuia(nuevoFormularioGuia());
      await Swal.fire({icon:"info",title:"Respuesta de la guía",text:texto(res?.respuestaCliente ?? "El servicio respondió a la solicitud."),heightAuto:false});
    } catch(e) {
      // Si el resultado de la emisión es incierto, no repetir automáticamente la guía.
      if (envioIniciado && montado.current) setGuiasInciertas(s => ({...s,[idFactura]:true}));
      if (montado.current) await Swal.fire({icon:"error",title:"No se pudo confirmar la guía",text:(envioIniciado?"Verifique el reporte de guías en el backend antes de reintentar. ":"")+errorMsg(e),heightAuto:false});
    } finally {
      accionRef.current = false;
      if (montado.current) {setDialogoConfirmacion(false);setOcupado("");}
    }
  }

  // ===================================================================
  // 8. ANULACIÓN OPCIONAL
  // El HTML Angular tenía el botón comentado. Por eso queda oculto de
  // forma predeterminada; sólo se muestra si permitirAnulacion === true.
  // ===================================================================
  async function anularFactura(f) {
    if (!permitirAnulacion || anulada(f) || f.id == null || accionRef.current) return;
    accionRef.current = true; setDialogoConfirmacion(true);
    let envioIniciado = false;
    try {
      if (!(await confirmar("Confirmar anulación", "¿Desea anular la factura " + numeroFactura(f) + "? Esta operación es irreversible.", "Sí, anular"))) return;
      setDialogoConfirmacion(false);setOcupado("Procesando anulación…");
      envioIniciado = true;
      const res = await serviceFactura.AnularFactura(f.id,agenciaId);
      // Reconsulta los registros después de la operación; no supone un estado autorizado.
      if (consulta) await cargarReporte(consulta);
      if (montado.current) await Swal.fire({icon:"info",title:"Respuesta del backend",text:typeof res === "string" ? res : "Solicitud procesada. Revise el estado del comprobante.",heightAuto:false});
    } catch(e) {
      if (envioIniciado && montado.current) {setFacturas([]);setConsulta(null);}
      if (montado.current) await Swal.fire({icon:"error",title:"No se pudo confirmar la anulación",text:(envioIniciado?"Consulte el reporte antes de reintentar. ":"")+errorMsg(e),heightAuto:false});
    } finally {
      accionRef.current = false;
      if (montado.current) {setDialogoConfirmacion(false);setOcupado("");}
    }
  }

  // Botones por fila. Se conserva el bloqueo de acciones de una factura anulada
  // que existía en el HTML de Angular; exportarla sí sigue siendo posible.
  function Acciones({f}) {
    const inactivo = bloqueado || Boolean(filtrosCambiaron) || anulada(f) || f.id == null;
    return <div className="qsoft-reporte-acciones">
      {puedeGuia&&<button type="button" className="qsoft-reporte-accion bg-amber-100 text-amber-800" title={guiasInciertas[f.id]?"Verifique la guía anterior en el backend":"Generar guía de remisión"} aria-label="Generar guía de remisión" disabled={inactivo||Boolean(guiasInciertas[f.id])} onClick={()=>nuevaGuia(f)}><Icono icono={FaTruckMoving}/></button>}
      <button type="button" className="qsoft-reporte-accion bg-red-100 text-red-700" title="Ver RIDE" aria-label="Ver RIDE PDF" disabled={inactivo} onClick={()=>verPDF(f)}><Icono icono={FaFilePdf}/></button>
      <button type="button" className="qsoft-reporte-accion bg-blue-100 text-blue-700" title="Enviar correo" aria-label="Enviar comprobante por correo" disabled={inactivo||f.facturacliente?.id==null} onClick={()=>enviarCorreo(f)}><Icono icono={FaEnvelope}/></button>
      <button type="button" className="qsoft-reporte-accion bg-teal-100 text-teal-800" title="Ver detalle" aria-label="Ver detalle de factura" disabled={inactivo} onClick={()=>verDetalle(f)}><Icono icono={FaListAlt}/></button>
      {permitirAnulacion&&<button type="button" className="qsoft-reporte-accion bg-red-100 text-red-700" title="Anular factura" aria-label="Anular factura" disabled={inactivo} onClick={()=>anularFactura(f)}><Icono icono={FaMinusCircle}/></button>}
    </div>;
  }

  // ===================================================================
  // 9. INTERFAZ: NAV OSCURA, FILTROS, INDICADORES Y LISTADO RESPONSIVO
  // ===================================================================
  return <div className="qsoft-reportes min-w-0 text-slate-800">
    <style>{estilos}</style>
    <nav className="qsoft-reportes-nav" aria-label="Reportes de facturación">
      <h1 className="flex min-w-0 items-center gap-2 text-lg font-bold sm:text-xl"><Icono icono={FaFileInvoiceDollar} size={23} className="text-teal-300"/> Reportes de facturación </h1>
      <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-700 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-600 disabled:opacity-50" onClick={volver} disabled={bloqueado}><Icono icono={FaArrowLeft}/> Menú principal</button>
    </nav>
    <main className="space-y-4 p-3 sm:p-5">
      {agenciaId==null&&<div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">No se encontró una agencia en la sesión. Inicie sesión antes de consultar.</div>}
      <section className={panel} aria-label="Filtros del reporte">
        <h2 className="mb-3 flex items-center gap-2 font-bold"><Icono icono={FaFilter} className="text-teal-700"/> Consultar comprobantes</h2>
        <form className="qsoft-reporte-filtros items-end" onSubmit={buscar}>
          <div className="min-w-0">
            <p className="mb-1 text-xs font-semibold text-slate-600">Tipo de reporte</p>
            <div className="qsoft-tipo-reporte">
              <button type="button" disabled={bloqueado} aria-pressed={factTipo} onClick={()=>setFactTipo(true)}>Emitidas</button>
              <button type="button" className="qsoft-tipo-anulada" disabled={bloqueado} aria-pressed={!factTipo} onClick={()=>setFactTipo(false)}>Anuladas</button>
            </div>
          </div>
          <Campo etiqueta="Fecha inicial"><input className={input} type="date" value={f1} max={f2||undefined} onChange={e=>setF1(e.target.value)} required disabled={bloqueado}/></Campo>
          <Campo etiqueta="Fecha final"><input className={input} type="date" value={f2} min={f1||undefined} onChange={e=>setF2(e.target.value)} required disabled={bloqueado}/></Campo>
          <Campo etiqueta="Ambiente"><select className={input} value={ambiente} onChange={e=>setAmbiente(e.target.value)} disabled={bloqueado}><option value="PRODUCCION">PRODUCCIÓN</option><option value="PRUEBAS">PRUEBAS</option></select></Campo>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primary} disabled={!habilitado}><Icono icono={FaSearch}/> Consultar</button>
            <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50" disabled={!habilitado||!facturas.length||Boolean(filtrosCambiaron)} onClick={exportarExcel}><Icono icono={FaFileExcel}/> Excel</button>
          </div>
        </form>
      </section>
      {consulta&&<section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Resumen del reporte">
        <div className={panel}><p className="text-xs font-semibold uppercase text-slate-500">Comprobantes</p><p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">{facturas.length}</p></div>
        <div className={panel}><p className="text-xs font-semibold uppercase text-slate-500">Total registrado</p><p className="mt-2 break-words text-3xl font-bold tabular-nums text-teal-800">{usd(totales.total)}</p>{totales.incompletos>0&&<p className="mt-1 text-xs text-amber-800">Total parcial: {totales.incompletos} sin importe válido.</p>}</div>
        <div className={panel}><p className="text-xs font-semibold uppercase text-slate-500">Consulta realizada</p><p className="mt-2 flex items-center gap-2 text-sm font-semibold"><Icono icono={FaCalendarAlt}/>{consulta.f1} — {consulta.f2}</p><div className="mt-1 flex flex-wrap gap-2"><Estado valor={consulta.estado==="NORMAL"?"EMITIDAS":"ANULADA"}/><span className="rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">{consulta.ambiente}</span></div></div>
      </section>}
      {filtrosCambiaron&&<div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><Icono icono={FaExclamationTriangle}/> Los filtros cambiaron. Presione Consultar para actualizar el reporte; las acciones del listado quedan deshabilitadas hasta entonces.</div>}

      <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" aria-label="Listado de facturas">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3"><h2 className="flex items-center gap-2 font-bold"><Icono icono={FaReceipt} className="text-teal-700"/> Comprobantes electrónicos</h2><span className="text-sm text-slate-500">{facturas.length} registros</span></div>
        {!facturas.length?<p className="p-8 text-center text-sm text-slate-500">{consulta?"No existen registros para los filtros seleccionados.":"Seleccione las fechas, el ambiente y consulte los comprobantes."}</p>:<>
          {/* Escritorio: tabla con todos los campos del HTML Angular. */}
          <div className="hidden max-w-full overflow-x-auto lg:block">
            <table className="qsoft-reporte-table">
              <thead><tr>{["Fecha","Factura #","Cliente","Identificación","Clave de acceso","Autorización","Ambiente","Estado","Total factura","Acciones"].map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
              <tbody>{facturas.map((f,i)=><tr key={f.id??i}>
                <td className="whitespace-nowrap">{mostrarFecha(f.fecha)}</td>
                <td className="whitespace-nowrap font-semibold">{numeroFactura(f)}</td>
                <td className="min-w-[150px] break-words">{nombreCliente(f.facturacliente)}</td>
                <td className="whitespace-nowrap font-mono text-xs">{texto(f.facturacliente?.cedula)}</td>
                <td><div className="qsoft-reporte-clave">{texto(f.claveAcceso)}</div></td>
                <td><Estado valor={f.estadoAutorizacion}/></td>
                <td><span className="text-xs font-semibold">{texto(f.ambiente)}</span></td>
                <td><Estado valor={f.facturaestado?.nombre}/></td>
                <td className="whitespace-nowrap text-right font-bold tabular-nums">{usd(f.facturatotalfinal)}</td>
                <td><Acciones f={f}/></td>
              </tr>)}</tbody>
            </table>
          </div>
          {/* Celulares y tabletas: cada factura se convierte en una tarjeta legible. */}
          <div className="space-y-3 bg-slate-50 p-3 lg:hidden">
            {facturas.map((f,i)=><article key={f.id??i} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="font-bold text-slate-900">{numeroFactura(f)}</p><p className="text-xs text-slate-500">{mostrarFecha(f.fecha)}</p></div><strong className="text-lg tabular-nums text-teal-800">{usd(f.facturatotalfinal)}</strong></div>
              <p className="mt-2 break-words text-sm font-semibold">{nombreCliente(f.facturacliente)}</p>
              <p className="text-xs text-slate-500">Identificación: {texto(f.facturacliente?.cedula)}</p>
              <div className="my-2 flex flex-wrap gap-2"><Estado valor={f.estadoAutorizacion}/><Estado valor={f.facturaestado?.nombre}/><span className="rounded bg-slate-100 px-2 py-1 text-xs">{texto(f.ambiente)}</span></div>
              <p className="break-all text-[11px] text-slate-500">Clave: {texto(f.claveAcceso)}</p>
              <div className="mt-3 border-t border-slate-100 pt-2"><Acciones f={f}/></div>
            </article>)}
          </div>
        </>}
      </section>
    </main>

    {ocupado&&createPortal(<div role="status" aria-live="polite" className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-slate-950/65 p-4 text-center text-white"><Spinner/><p className="rounded-lg bg-slate-900/80 px-4 py-2 font-semibold">{ocupado}</p></div>,document.body)}

    {/* ==============================================================
        10. MODALES: INFORMACIÓN, RIDE PDF Y GUÍA DE REMISIÓN
        ============================================================== */}
    {modal==="detalle"&&detalle&&<Modal titulo={`Detalle de factura · ${numeroFactura(seleccionada)}`} cerrar={cerrarModal} bloqueado={bloqueado}>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Dato etiqueta="Factura" valor={numeroFactura(seleccionada)}/>
        <Dato etiqueta="Fecha" valor={mostrarFecha(detalle.fecha)}/>
        <Dato etiqueta="Autorización" valor={detalle.estadoAutorizacion}/>
        <Dato etiqueta="Creado por" valor={[detalle.facturausuario?.nombre,detalle.facturausuario?.apellido].filter(Boolean).join(" ")}/>
        <Dato etiqueta="Clave de acceso" valor={detalle.claveAcceso} clase="sm:col-span-2"/>
        <Dato etiqueta="Identificación" valor={detalle.facturacliente?.cedula}/>
        <Dato etiqueta="Cliente" valor={nombreCliente(detalle.facturacliente)}/>
        <Dato etiqueta="Correo electrónico" valor={detalle.facturacliente?.email} clase="sm:col-span-2"/>
        <Dato etiqueta="Tipo de emisión" valor={detalle.tipoemision}/>
        <Dato etiqueta="Ambiente / Modo" valor={[detalle.ambiente,detalle.tipofact].filter(Boolean).join(" · ")}/>
        <Dato etiqueta="Estado de la factura" valor={detalle.facturaestado?.nombre}/>
        {/* No se declara firmado SI si el backend no informa ese dato. */}
        <Dato etiqueta="Firmado" valor={detalle.firmado===true?"SÍ":detalle.firmado===false?"NO":detalle.firmado}/>
      </div>
      <div className="qsoft-reporte-detalle mt-4">
        <section className="qsoft-reporte-detalle-tabla">
          <h3 className="mb-3 font-bold">Detalle de productos y servicios</h3>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="qsoft-reporte-table"><thead><tr>{["Cantidad","Código","Descripción","Precio sin IVA","Cod. impuesto","Impuesto","Subtotal"].map(x=><th key={x}>{x}</th>)}</tr></thead>
              <tbody>{(Array.isArray(detalle.facturadetalle)?detalle.facturadetalle:[]).map((fd,i)=><tr key={fd.id??i}>
                <td>{texto(fd.cantidad)}</td><td>{texto(fd.detalleproducto?.codigoP)}</td><td>{texto(fd.detalleproducto?.nombre).toUpperCase()}</td><td>{usd(fd.precio)}</td><td>{texto(fd.codimpuesto??fd.detalleproducto?.tarifa?.codPorcentaje)}</td><td>{usd(fd.totalImpuesto)}</td><td className="font-bold">{importe(fd.precio)!==null&&importe(fd.cantidad)!==null?usd(Number(fd.precio)*Number(fd.cantidad)):"—"}</td>
              </tr>)}</tbody>
            </table>
            {!detalle.facturadetalle?.length&&<p className="p-5 text-center text-sm text-slate-500">No se recibió el detalle de productos.</p>}
          </div>
        </section>
        <aside className="qsoft-reporte-resumen">
          <h3 className="bg-[#142234] px-4 py-3 font-bold text-white">Resumen de factura</h3>
          <dl className="space-y-2 p-4 text-sm">
            {tarifas.map(t=><div className="flex justify-between gap-2" key={t}><dt>Subtotal {t}%</dt><dd className="font-semibold tabular-nums">{usd(detalle["facturasubtotal"+t])}</dd></div>)}
            {[["Total sin impuestos",detalle.facturasubtotalsinimpuestos],["Impuestos",detalle.facturaimpuestos],["Propina",detalle.facturapropina]].map(([k,v])=><div className="flex justify-between gap-2" key={k}><dt>{k}</dt><dd className="font-semibold tabular-nums">{usd(v)}</dd></div>)}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-100 bg-teal-50 p-3"><dt className="font-bold">TOTAL</dt><dd className="text-xl font-bold tabular-nums text-teal-800">{usd(detalle.facturatotalfinal)}</dd></div>
          </dl>
        </aside>
      </div>
    </Modal>}
    {modal==="ride"&&pdf&&<Modal titulo={`RIDE · ${numeroFactura(seleccionada)}`} cerrar={cerrarModal} bloqueado={bloqueado} pie={<a className={primary} href={pdf.url} download={pdf.nombre}><Icono icono={FaDownload}/> Descargar PDF</a>}>
      <iframe title="Representación impresa del comprobante" src={pdf.url} className="w-full rounded-lg border border-slate-200 bg-slate-100" style={{height:"65dvh",minHeight:240}}/>
      <p className="mt-2 text-xs text-slate-500">Si su navegador no muestra el PDF, utilice Descargar PDF.</p>
    </Modal>}
    {modal==="guia"&&seleccionada&&<Modal titulo={`Guía de remisión · ${numeroFactura(seleccionada)}`} cerrar={cerrarModal} bloqueado={bloqueado}>
      {!vehiculos.length&&<div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">La agencia no tiene vehículos/conductores disponibles.</div>}
      <form className="space-y-4" onSubmit={grabarGuia}>
        <fieldset disabled={bloqueado} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Campo etiqueta="Fecha de inicio"><input className={input} type="date" value={formGuia.fi} max={formGuia.ff||undefined} onChange={e=>campoGuia("fi",e.target.value)} required/></Campo>
            <Campo etiqueta="Fecha de fin"><input className={input} type="date" value={formGuia.ff} min={formGuia.fi||undefined} onChange={e=>campoGuia("ff",e.target.value)} required/></Campo>
            <Campo etiqueta="Conductor / Vehículo"><select className={input} value={formGuia.vehiculoguia} onChange={e=>campoGuia("vehiculoguia",e.target.value)} required><option value="">Seleccione un conductor</option>{vehiculos.map(v=><option key={v.id} value={String(v.id)}>{texto(v.razonsocial).toUpperCase()} | {texto(v.placa).toUpperCase()}</option>)}</select></Campo>
          </div>
          {[[ "partida","Dirección de partida"],["destino","Dirección de destino"],["motivo","Motivo del traslado"]].map(([k,label])=><Campo key={k} etiqueta={label}><textarea className={input+" resize-y"} rows={2} value={formGuia[k]} onChange={e=>campoGuia(k,e.target.value)} required/></Campo>)}
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3">
          <button className={btn} type="button" disabled={bloqueado} onClick={cerrarModal}><Icono icono={FaTimes}/> Cerrar</button>
          <button className={primary} type="submit" disabled={bloqueado||!vehiculos.length||Boolean(guiasInciertas[seleccionada.id])}><Icono icono={FaTruckMoving}/> Generar guía de remisión</button>
        </div>
      </form>
    </Modal>}
  </div>;
}
