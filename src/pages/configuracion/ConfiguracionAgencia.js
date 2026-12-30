// QSoft | Configuración de la agencia
// React + JavaScript + Tailwind CSS + SweetAlert2 + react-icons.
// Usa la instancia Axios y los servicios existentes; no depende de Angular.
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import Swal from "sweetalert2";
import Spinner from "../../componets/Spinner.js";
import { serviceAgencia } from "../../services/ServiceAgencia";
import { subirImagenesArchivos } from "../../services/SubirImagenesArchivos";
import {
  FaArrowLeft, FaBuilding, FaExclamationTriangle, FaChevronRight,
  FaFileInvoice, FaImage, FaKey, FaSave, FaShieldAlt,
  FaSyncAlt, FaTruck, FaUpload, FaEye, FaEyeSlash,
} from "react-icons/fa";

// ---------------------------------------------------------------------
// 1. Configuración de los paneles y campos reales del backend Angular.
// ---------------------------------------------------------------------
const CAMPOS_GENERAL = [
  "razonSocial", "nombreComercial", "ruc", "direccionMatriz",
  "direccionSucursal", "telefono", "ambiente", "tipoEmision",
  "contabilidad", "manuAuto", "offline", "Rimpe",
  "ContribuyenteEsp", "EtiquetaContribuyente",
];
const SECUENCIAS = {
  factura: { titulo: "Facturación electrónica", campos: ["estab", "ptoemision", "secuencia"] },
  retencion: { titulo: "Retenciones electrónicas", campos: ["Restab", "Rptoemision", "Rsecuencia"] },
  remision: { titulo: "Guías de remisión", campos: ["Remisionestab", "Remisionptoemision", "RemisionRsecuencia"] },
};
const BOOLEANS = new Set(["contabilidad", "manuAuto", "offline", "Rimpe", "ContribuyenteEsp"]);
const CAMPOS_EDITABLES = [
  ...CAMPOS_GENERAL, ...Object.values(SECUENCIAS).flatMap((s) => s.campos),
];
// Lista exacta de campos que enviaba el formulario de Angular.
// Nunca enviar flags de permisos, roles ni una agencia elegida desde la UI.
const CAMPOS_API = ["id", ...CAMPOS_EDITABLES, "firma", "pass", "logo", "opt2"];
const CODIGOS = new Set(Object.values(SECUENCIAS).flatMap((s) => s.campos.slice(0, 2)));
const CONTADORES = new Set(Object.values(SECUENCIAS).map((s) => s.campos[2]));

const paneles = [
  { id: "general", titulo: "Información de la agencia", descripcion: "Datos generales", Icon: FaBuilding },
  { id: "factura", titulo: "Facturación electrónica", descripcion: "Establecimiento y secuencia", Icon: FaFileInvoice },
  { id: "retencion", titulo: "Retenciones", descripcion: "Establecimiento y secuencia", Icon: FaFileInvoice, permiso: "retencion" },
  { id: "remision", titulo: "Guías de remisión", descripcion: "Establecimiento y secuencia", Icon: FaTruck, permiso: "remision" },
  { id: "firma", titulo: "Firma electrónica", descripcion: "Certificado digital", Icon: FaKey },
  { id: "logo", titulo: "Logo de la empresa", descripcion: "Identidad visual", Icon: FaImage },
];
const input = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:bg-slate-100";
const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const card = "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm";
const texto = (v) => v == null ? "" : String(v);
const flag = (v) => v === true || v === 1 || ["true", "1", "si", "sí", "s"].includes(texto(v).toLowerCase().trim());
const propia = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// ---------------------------------------------------------------------
// 2. Sesión y utilidades de normalización. El backend sigue siendo quien
// autoriza el acceso a la agencia; el JWT decodificado solo orienta la UI.
// ---------------------------------------------------------------------
function leerSesion() {
  try {
    const token = localStorage.getItem("token");
    const d = token ? jwtDecode(token) : null;
    if (!d?.usuarioAgenciaid || !d?.usuarioId) return null;
    return {
      id: d.usuarioAgenciaid,
      razonSocial: texto(d.usuarioRazonSocial),
      retencion: flag(d.UsuarioAgenciaadiconal2 ?? d.UsuarioAgenciaadicional2),
      remision: flag(d.UsuarioOptRemision),
    };
  } catch {
    return null;
  }
}

function extraerAgencia(res, id) {
  const a = res?.agencia ?? res?.data ?? res;
  if (!a || Array.isArray(a) || typeof a !== "object" || texto(a.id) !== texto(id)) {
    throw new Error("No se pudo verificar la información de tu agencia.");
  }
  return a;
}

function valorVisible(campo, valor) {
  if (BOOLEANS.has(campo)) return flag(valor);
  const v = texto(valor);
  // Los códigos de establecimiento y punto de emisión conservan ceros.
  if (CODIGOS.has(campo) && /^\d{1,3}$/.test(v)) return v.padStart(3, "0");
  return v;
}

function normalizarForm(a) {
  const f = {};
  for (const k of CAMPOS_EDITABLES) f[k] = valorVisible(k, a?.[k]);
  return f;
}

// No incluir la contraseña ni el archivo del certificado en los datos del formulario.
function resumenAgencia(a, sesion) {
  return {
    id: a.id,
    firma: texto(a.firma),
    logo: texto(a.logo),
    facturacion: a.manuAuto == null || a.manuAuto === "" ? null : flag(a.manuAuto),
    offline: a.offline == null || a.offline === "" ? null : flag(a.offline),
    retencion: a.adicional2 == null ? sesion.retencion : flag(a.adicional2),
    remision: a.optRemision == null ? sesion.remision : flag(a.optRemision),
  };
}

function camposPanel(panel) {
  return panel === "general" ? CAMPOS_GENERAL : SECUENCIAS[panel]?.campos ?? [];
}

function cambiosPanel(panel, base, form) {
  if (!base || !form) return [];
  return camposPanel(panel).filter((k) => base[k] !== form[k]);
}

// Se validan únicamente los campos del panel que se está modificando.
function validarPanel(panel, f) {
  if (panel === "general") {
    const requeridos = {
      razonSocial: "Razón social", nombreComercial: "Nombre comercial",
      direccionMatriz: "Dirección matriz", direccionSucursal: "Dirección sucursal",
    };
    for (const [k, etiqueta] of Object.entries(requeridos)) {
      if (!texto(f[k]).trim()) throw new Error("Completa " + etiqueta.toLowerCase() + ".");
    }
    if (!/^\d{13}$/.test(texto(f.ruc).trim())) throw new Error("El RUC debe contener 13 dígitos.");
    if (!["PRUEBAS", "PRODUCCION"].includes(f.ambiente)) throw new Error("Selecciona el ambiente.");
    if (f.tipoEmision !== "NORMAL") throw new Error("Selecciona el tipo de emisión NORMAL.");
    if (f.Rimpe && f.ContribuyenteEsp) {
      throw new Error("No es posible seleccionar RIMPE y Contribuyente especial al mismo tiempo.");
    }
    return;
  }
  const campos = SECUENCIAS[panel]?.campos;
  if (!campos) throw new Error("Panel no válido.");
  if (!/^\d{3}$/.test(f[campos[0]]) || !/^\d{3}$/.test(f[campos[1]])) {
    throw new Error("Establecimiento y punto de emisión deben contener exactamente 3 dígitos.");
  }
  if (!/^\d{1,9}$/.test(f[campos[2]])) {
    throw new Error("El secuencial debe contener entre 1 y 9 dígitos.");
  }
}

function crearPayload(fresco, base, form, panel) {
  // El PUT Angular enviaba el formulario completo. Releer los datos antes de
  // guardar evita sobrescribir contadores, logo y firma leídos al abrir la página.
  // Solo se modifican los campos de este panel, no los de otros paneles.
  const actual = normalizarForm(fresco);
  const cambios = cambiosPanel(panel, base, form);
  if (!cambios.length) throw new Error("No hay cambios para guardar.");
  // Detectar cambios de otro terminal en cualquier campo del panel editado.
  if (camposPanel(panel).some((k) => actual[k] !== base[k])) {
    throw new Error("La información cambió en otro terminal. Recarga antes de guardar.");
  }
  const payload = {};
  for (const k of CAMPOS_API) {
    // En particular, la contraseña existente solo se conserva si la API
    // realmente la devuelve; no se fabrica ni se inserta en el estado de React.
    if (propia(fresco, k) && fresco[k] !== undefined) payload[k] = fresco[k];
  }
  for (const k of cambios) {
    if (BOOLEANS.has(k)) payload[k] = !!form[k];
    else if (CONTADORES.has(k) && typeof fresco[k] === "number") payload[k] = Number(form[k]);
    else payload[k] = texto(form[k]).trim();
  }
  return payload;
}

function secuenciaVista(f, campos) {
  if (!campos) return "—";
  const [a, b, c] = campos.map((k) => texto(f?.[k]));
  if (!/^\d{3}$/.test(a) || !/^\d{3}$/.test(b) || !/^\d{1,9}$/.test(c)) return "Sin configurar";
  return [a, b, c.padStart(9, "0")].join("-");
}

function fechaFirma(v) {
  if (v == null || v === "") return "No informado";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "No informado";
  return new Intl.DateTimeFormat("es-EC", {
    dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil",
  }).format(d);
}

function estadoCertificado(info) {
  if (!info?.valido) return { texto: "Sin fecha informada", clase: "bg-slate-100 text-slate-700" };
  const fin = new Date(info.valido).getTime();
  if (!Number.isFinite(fin)) return { texto: "Sin fecha informada", clase: "bg-slate-100 text-slate-700" };
  const inicio = info.emitido ? new Date(info.emitido).getTime() : NaN;
  if (Number.isFinite(inicio) && inicio > Date.now()) return { texto: "Aún no vigente", clase: "bg-amber-50 text-amber-800" };
  if (fin <= Date.now()) return { texto: "Vencido", clase: "bg-red-50 text-red-700" };
  if (fin - Date.now() <= 30 * 86400000) return { texto: "Vence pronto", clase: "bg-amber-50 text-amber-800" };
  return { texto: "Dentro del período de vigencia", clase: "bg-teal-50 text-teal-700" };
}

function urlLogo(v) {
  try {
    const u = new URL(v);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch { return ""; }
}

function validarArchivo(archivo, tipo) {
  if (!archivo || !archivo.size) throw new Error("Selecciona un archivo válido.");
  // Algunos navegadores no reconocen el MIME PKCS#12; el servidor debe
  // verificar el contenido y la contraseña real, no confiar en la extensión.
  if (tipo === "firma") {
    if (!/\.p12$/i.test(archivo.name)) throw new Error("Selecciona una firma electrónica .p12.");
    if (archivo.type && !["application/x-pkcs12", "application/pkcs12", "application/octet-stream"].includes(archivo.type)) {
      throw new Error("El tipo de archivo no corresponde a un certificado .p12.");
    }
  } else {
    if (!/\.(png|jpe?g)$/i.test(archivo.name) ||
        (archivo.type && !["image/png", "image/jpeg"].includes(archivo.type))) {
      throw new Error("El logo debe ser una imagen PNG o JPG.");
    }
  }
}

// ---------------------------------------------------------------------
// 3. Elementos visuales reutilizables.
// ---------------------------------------------------------------------
function Campo({ label, nombre, valor, onChange, disabled, opciones, maxLength, inputMode, required, placeholder }) {
  const id = useId();
  return <div className="min-w-0">
    <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-slate-600">{label}{required && <span className="ml-1 text-teal-700">*</span>}</label>
    {opciones ? (
      <select id={id} name={nombre} className={input} value={valor ?? ""} disabled={disabled} required={required} onChange={(e) => onChange(nombre, e.target.value)}>
        <option value="">Seleccionar...</option>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    ) : (
      <input id={id} name={nombre} className={input} type="text" value={valor ?? ""} disabled={disabled} required={required}
        maxLength={maxLength} inputMode={inputMode} placeholder={placeholder} onChange={(e) => onChange(nombre, e.target.value)} />
    )}
  </div>;
}

function Opcion({ titulo, descripcion, checked, onChange, disabled }) {
  return <label className={"flex min-w-0 cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors " +
    (checked ? "border-teal-200 bg-teal-50/60" : "border-slate-200 bg-white") + (disabled ? " opacity-60" : "")}>
    <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-teal-700" checked={!!checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
    <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{titulo}</span>{descripcion && <span className="mt-1 block text-xs leading-relaxed text-slate-500">{descripcion}</span>}</span>
  </label>;
}

function EncabezadoPanel({ Icon, titulo, descripcion, children }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-lg text-teal-700"><Icon aria-hidden="true" /></span>
      <div className="min-w-0"><h2 className="text-lg font-bold leading-tight text-slate-900">{titulo}</h2>{descripcion && <p className="mt-1 text-xs text-slate-500">{descripcion}</p>}</div>
    </div>{children}
  </div>;
}

function Alerta({ children, error = false }) {
  return <div role={error ? "alert" : "status"} className={"flex items-start gap-2 rounded-lg border p-3 text-sm " +
    (error ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-900")}>
    <FaExclamationTriangle aria-hidden="true" className="mt-0.5 shrink-0" /><div className="min-w-0 break-words">{children}</div>
  </div>;
}

function Carga({ textoCarga = "Cargando información..." }) {
  return <div role="status" className="flex min-h-[200px] flex-col items-center justify-center gap-3 p-5 text-sm text-slate-500"><Spinner /><span>{textoCarga}</span></div>;
}

function Progreso({ valor }) {
  return <div role="status" className="space-y-2">
    <div className="flex justify-between text-xs font-semibold text-slate-600"><span>{valor === 100 ? "Procesando en el servidor..." : "Subiendo archivo..."}</span><span>{valor == null ? "" : valor + "%"}</span></div>
    <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Progreso de carga" aria-valuenow={valor == null ? undefined : valor}>
      <div className={"h-full rounded-full bg-teal-600 transition-all " + (valor == null ? "w-1/3 animate-pulse" : "")} style={valor == null ? undefined : { width: valor + "%" }} />
    </div>
  </div>;
}

function PieGuardar({ dirty, ocupado, onReset }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
    <span className="text-xs font-medium text-slate-500">{dirty ? "Cambios sin guardar" : "Sin cambios pendientes"}</span>
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className={btn} disabled={!dirty || ocupado} onClick={onReset}>Restablecer</button>
      <button type="submit" className={primary} disabled={!dirty || ocupado}><FaSave /> {ocupado ? "Guardando..." : "Actualizar información"}</button>
    </div>
  </div>;
}

// ---------------------------------------------------------------------
// 4. Formularios: información general y secuencias de comprobantes.
// ---------------------------------------------------------------------
function PanelGeneral({ form, cambiar, dirty, ocupado, onSave, reset }) {
  const props = (nombre) => ({ nombre, valor: form[nombre], onChange: cambiar, disabled: ocupado });
  return <section className={card}>
    <EncabezadoPanel Icon={FaBuilding} titulo="Información de la agencia" descripcion="Datos del emisor y configuración de emisión" />
    <form className="space-y-6 p-4 sm:p-6" onSubmit={onSave}>
      <div>
        <h3 className="mb-3 text-sm font-bold text-slate-800">Identificación de la empresa</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Campo label="Razón social" {...props("razonSocial")} required />
          <Campo label="Nombre comercial" {...props("nombreComercial")} required />
          <Campo label="RUC" {...props("ruc")} maxLength={13} inputMode="numeric" required />
          <Campo label="Teléfono" {...props("telefono")} inputMode="tel" />
          <Campo label="Dirección matriz" {...props("direccionMatriz")} required />
          <Campo label="Dirección sucursal" {...props("direccionSucursal")} required />
        </div>
      </div>
      <div className="border-t border-slate-200 pt-5">
        <h3 className="mb-3 text-sm font-bold text-slate-800">Emisión electrónica</h3>
        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Campo label="Ambiente" {...props("ambiente")} required opciones={[["PRUEBAS", "Pruebas"], ["PRODUCCION", "Producción"]]} />
          <Campo label="Tipo de emisión" {...props("tipoEmision")} required opciones={[["NORMAL", "Normal"]]} />
        </div>
        <div className="grid grid-cols-1 gap-2 xl:grid-cols-3">
          <Opcion titulo="Lleva contabilidad" checked={form.contabilidad} disabled={ocupado} onChange={(v) => cambiar("contabilidad", v)} />
          <Opcion titulo="Facturación electrónica" checked={form.manuAuto} disabled={ocupado} onChange={(v) => cambiar("manuAuto", v)} />
          <Opcion titulo="Facturación offline" checked={form.offline} disabled={ocupado} onChange={(v) => cambiar("offline", v)} />
        </div>
      </div>
      <div className="border-t border-slate-200 pt-5">
        <h3 className="mb-3 text-sm font-bold text-slate-800">Régimen tributario</h3>
        <div className="mb-4 grid grid-cols-1 gap-2 md:grid-cols-2">
          <Opcion titulo="RIMPE" checked={form.Rimpe} disabled={ocupado} onChange={(v) => cambiar("Rimpe", v)} />
          <Opcion titulo="Contribuyente especial" checked={form.ContribuyenteEsp} disabled={ocupado} onChange={(v) => cambiar("ContribuyenteEsp", v)} />
        </div>
        {form.Rimpe && form.ContribuyenteEsp && <div className="mb-3"><Alerta error>No puedes seleccionar las dos opciones simultáneamente.</Alerta></div>}
        <Campo label="Número de contribuyente o leyenda RIMPE" {...props("EtiquetaContribuyente")} />
      </div>
      <PieGuardar dirty={dirty} ocupado={ocupado} onReset={reset} />
    </form>
  </section>;
}

function PanelSecuencia({ panel, form, cambiar, dirty, ocupado, onSave, reset }) {
  const { titulo, campos } = SECUENCIAS[panel];
  const Icon = panel === "remision" ? FaTruck : FaFileInvoice;
  return <section className={card}>
    <EncabezadoPanel Icon={Icon} titulo={titulo} descripcion="Numeración de comprobantes" />
    <form className="space-y-5 p-4 sm:p-6" onSubmit={onSave}>
      <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-4">
        <p className="text-xs font-semibold text-teal-700">Establecimiento - Punto de emisión - Secuencial</p>
        <p className="mt-2 break-all font-mono text-xl font-bold tracking-wide text-slate-900 sm:text-3xl">{secuenciaVista(form, campos)}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {campos.map((k, i) => <Campo key={k} label={["Establecimiento", "Punto de emisión", "Secuencial"][i]} nombre={k} valor={form[k]} onChange={cambiar} disabled={ocupado} inputMode="numeric" maxLength={i < 2 ? 3 : 9} required />)}
      </div>
      <Alerta>Verifica los datos antes de guardar. No reinicies un secuencial que ya esté en uso.</Alerta>
      <PieGuardar dirty={dirty} ocupado={ocupado} onReset={reset} />
    </form>
  </section>;
}

// ---------------------------------------------------------------------
// 5. Firma y logo. El archivo y su contraseña nunca se guardan en
// localStorage ni se imprimen en consola. Los uploads son confirmados
// mediante la respuesta de la API y la recarga posterior de sus datos.
// ---------------------------------------------------------------------
function PanelFirma({ datos, certificado, cargandoFirma, errorFirma, reemplazar, setReemplazar,
  archivo, elegir, password, setPassword, ocupado, progreso, enviar, limpiar, revalidar }) {
  const inputRef = useRef(null);
  const [mostrar, setMostrar] = useState(false);
  const id = useId();
  const status = estadoCertificado(certificado);
  const mostrarCarga = reemplazar || !datos.firma;
  useEffect(() => { if (!mostrarCarga) setMostrar(false); }, [mostrarCarga]);
  return <section className={card}>
    <EncabezadoPanel Icon={FaKey} titulo="Firma electrónica" descripcion="Consulta y actualización del certificado digital" />
    <div className="space-y-5 p-4 sm:p-6">
      {datos.firma && !mostrarCarga ? <>
        {cargandoFirma ? <Carga textoCarga="Verificando certificado..." /> : errorFirma ? (
          <><Alerta error>{errorFirma}</Alerta><button type="button" className={btn} onClick={revalidar} disabled={ocupado}><FaSyncAlt /> Consultar certificado</button></>
        ) : certificado ? (
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-bold text-slate-800"><FaShieldAlt className="text-teal-700" /> Información del certificado</span>
              <span className={"rounded-full px-3 py-1 text-xs font-semibold " + status.clase}>{status.texto}</span>
            </div>
            <dl className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">Titular</dt><dd className="mt-1 break-words text-sm font-bold text-slate-800">{texto(certificado.name).toUpperCase() || "No informado"}</dd></div>
              <div><dt className="text-xs text-slate-500">Entidad emisora</dt><dd className="mt-1 break-words text-sm font-bold text-slate-800">{texto(certificado.entidad) || "No informado"}</dd></div>
              <div><dt className="text-xs text-slate-500">Emitido</dt><dd className="mt-1 text-sm font-bold text-slate-800">{fechaFirma(certificado.emitido)}</dd></div>
              <div><dt className="text-xs text-slate-500">Válido hasta</dt><dd className="mt-1 text-sm font-bold text-slate-800">{fechaFirma(certificado.valido)}</dd></div>
            </dl>
          </div>
        ) : <Alerta>No se pudo obtener la información del certificado registrado.</Alerta>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={primary} disabled={ocupado || cargandoFirma} onClick={() => setReemplazar(true)}><FaUpload /> Cargar nueva firma</button>
        </div>
      </> : (
        <form onSubmit={enviar} className="space-y-4">
          <label className="block text-xs font-semibold text-slate-600" htmlFor={id}>Archivo de firma electrónica (.p12)</label>
          <input ref={inputRef} id={id} type="file" accept=".p12,application/x-pkcs12,application/pkcs12" className="sr-only" disabled={ocupado} onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center hover:border-teal-400 disabled:opacity-50" onClick={() => inputRef.current?.click()} disabled={ocupado}>
            <FaKey className="text-xl text-teal-700" /><span className="break-all text-sm font-bold text-slate-800">{archivo?.name || "Seleccionar archivo .p12"}</span><span className="text-xs text-slate-500">Certificado digital</span>
          </button>
          <div>
            <label htmlFor={id + "-pass"} className="mb-1.5 block text-xs font-semibold text-slate-600">Contraseña de la firma</label>
            <div className="relative">
              <input id={id + "-pass"} type={mostrar ? "text" : "password"} className={input + " pr-12"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={ocupado} required />
              <button type="button" aria-label={mostrar ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute inset-y-0 right-0 px-4 text-slate-600" onClick={() => setMostrar(!mostrar)} disabled={ocupado}>{mostrar ? <FaEyeSlash /> : <FaEye />}</button>
            </div>
          </div>
          <Alerta>La API actual recibe la contraseña como parte de la ruta. Recomendamos migrarla al cuerpo de la solicitud para evitar que quede en registros de acceso.</Alerta>
          {ocupado && <Progreso valor={progreso} />}
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" className={btn} onClick={limpiar} disabled={ocupado}>{datos.firma ? "Cancelar" : "Limpiar"}</button>
            <button type="submit" className={primary} disabled={!archivo || !password || ocupado}><FaUpload /> Subir certificado</button>
          </div>
        </form>
      )}
    </div>
  </section>;
}

function PanelLogo({ datos, archivo, elegir, ocupado, progreso, enviar, limpiar }) {
  const inputRef = useRef(null);
  const id = useId();
  const [preview, setPreview] = useState("");
  const [fallo, setFallo] = useState(false);
  // Revoca la URL temporal al cambiar de imagen o desmontar el panel.
  useEffect(() => {
    if (!archivo) { setPreview(""); return undefined; }
    const u = URL.createObjectURL(archivo);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [archivo]);
  const src = preview || urlLogo(datos.logo);
  useEffect(() => { setFallo(false); }, [src]);
  return <section className={card}>
    <EncabezadoPanel Icon={FaImage} titulo="Logo de la empresa" descripcion="Imagen de identificación de la agencia" />
    <form className="space-y-5 p-4 sm:p-6" onSubmit={enviar}>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
          <p className="text-xs font-semibold text-slate-500">{archivo ? "Vista previa" : "Logo actual"}</p>
          {src && !fallo ? <img className="max-h-44 w-full max-w-[300px] object-contain" src={src} alt="Logo de la agencia" referrerPolicy="no-referrer" onError={() => setFallo(true)} /> : <><FaImage className="text-5xl text-slate-300" /><p className="text-sm text-slate-500">{fallo ? "No se pudo cargar la imagen" : "No hay logo registrado"}</p></>}
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-3">
          <input id={id} ref={inputRef} type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" className="sr-only" disabled={ocupado} onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" onClick={() => inputRef.current?.click()} disabled={ocupado} className="flex w-full min-w-0 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white p-5 text-center hover:border-teal-400 disabled:opacity-50">
            <FaImage className="text-2xl text-teal-700" /><span className="break-all text-sm font-bold text-slate-800">{archivo?.name || "Seleccionar imagen"}</span><span className="text-xs text-slate-500">PNG o JPG</span>
          </button>
          {archivo && <p className="text-xs text-slate-500">{(archivo.size / 1024).toFixed(0)} KB · Vista previa sin guardar</p>}
          {ocupado && <Progreso valor={progreso} />}
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
        <button type="button" className={btn} disabled={!archivo || ocupado} onClick={limpiar}>Cancelar selección</button>
        <button type="submit" className={primary} disabled={!archivo || ocupado}><FaUpload /> Subir logo</button>
      </div>
    </form>
  </section>;
}

// ---------------------------------------------------------------------
// 6. Diseño 3: dashboard de acceso a los módulos de configuración.
// Los indicadores reflejan los datos guardados, no los cambios sin guardar.
// ---------------------------------------------------------------------
function estadoResumenFirma(datos, certificado, cargandoFirma, errorFirma) {
  if (!datos.firma) return { texto: "Sin configurar", clase: "bg-slate-100 text-slate-600" };
  if (cargandoFirma) return { texto: "Consultando...", clase: "bg-slate-100 text-slate-600" };
  if (errorFirma || !certificado) return { texto: "No verificada", clase: "bg-amber-50 text-amber-800" };
  const estado = estadoCertificado(certificado);
  return estado.texto === "Dentro del período de vigencia"
    ? { ...estado, texto: "Vigente por fecha" }
    : estado;
}

const COLORES_MODULO = {
  general: "bg-blue-50 text-blue-700",
  factura: "bg-teal-50 text-teal-700",
  retencion: "bg-violet-50 text-violet-700",
  remision: "bg-sky-50 text-sky-700",
  firma: "bg-amber-50 text-amber-700",
  logo: "bg-indigo-50 text-indigo-700",
};

function DashboardAgencia({ datos, base, nombre, disponibles, certificado,
  cargandoFirma, errorFirma, ocupado, onOpen }) {
  const [falloLogo, setFalloLogo] = useState(false);
  const logo = urlLogo(datos.logo);
  useEffect(() => { setFalloLogo(false); }, [logo]);
  const firma = estadoResumenFirma(datos, certificado, cargandoFirma, errorFirma);
  const estadoFacturacion = datos.facturacion == null ? "No informado" : datos.facturacion ? "Habilitada" : "Deshabilitada";
  const estadoEmision = datos.offline == null ? "Modo no informado" : datos.offline ? "Offline" : "Online";
  const ambiente = base.ambiente;
  const estados = [
    {
      id: "factura", titulo: "Facturación electrónica", valor: estadoFacturacion,
      detalle: "Configuración de emisión",
      Icon: FaFileInvoice,
      estilo: datos.facturacion === true ? "text-teal-700" : "text-slate-600",
    },
    {
      id: "firma", titulo: "Firma electrónica", valor: firma.texto,
      detalle: certificado?.valido ? "Vencimiento: " + fechaFirma(certificado.valido) : "Certificado digital",
      Icon: FaShieldAlt, estilo: firma.clase.split(" ").pop(),
    },
    {
      id: "general", titulo: "Modo de emisión", valor: estadoEmision,
      detalle: base.tipoEmision ? "Tipo: " + base.tipoEmision : "Tipo no informado",
      Icon: FaBuilding,
      estilo: "text-slate-800",
    },
  ];

  function detalleModulo(id) {
    if (SECUENCIAS[id]) return secuenciaVista(base, SECUENCIAS[id].campos);
    if (id === "firma") return firma.texto;
    if (id === "logo") return datos.logo ? "Logo registrado" : "Sin logo";
    return base.nombreComercial || "Información comercial y tributaria";
  }

  return <div className="space-y-5">
    {/* Resumen de identificación de la empresa. */}
    <section className={card + " flex flex-wrap items-center gap-4 p-5 sm:flex-nowrap sm:p-6"}>
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 sm:h-24 sm:w-24">
        {logo && !falloLogo
          ? <img src={logo} alt="Logo de la agencia" className="h-full w-full object-contain" referrerPolicy="no-referrer" onError={() => setFalloLogo(true)} />
          : <FaBuilding className="text-3xl text-slate-400" aria-hidden="true" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Mi agencia</p>
        <h2 className="mt-1 break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{nombre}</h2>
        {base.nombreComercial && base.nombreComercial !== nombre && <p className="mt-1 break-words text-sm text-slate-600">{base.nombreComercial}</p>}
        <p className="mt-1 break-words text-sm text-slate-500">RUC: <span className="font-medium text-slate-700">{base.ruc || "No informado"}</span></p>
        {base.direccionSucursal && <p className="mt-1 break-words text-xs text-slate-500">{base.direccionSucursal}</p>}
      </div>
      <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 sm:w-auto sm:min-w-[160px]">
        <p className="text-xs font-medium text-slate-500">Ambiente</p>
        <div className={"mt-1 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold " + (ambiente === "PRODUCCION" ? "bg-teal-100 text-teal-800" : ambiente === "PRUEBAS" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-600")}>
          <span className="h-2 w-2 rounded-full bg-current" />
          {ambiente === "PRODUCCION" ? "Producción" : ambiente === "PRUEBAS" ? "Pruebas" : ambiente || "No informado"}
        </div>
      </div>
    </section>

    {/* Indicadores: no se presume que emitir o autorizar ante el SRI funcione. */}
    <section aria-label="Estado de la configuración" className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {estados.map(({ id, titulo, valor, detalle, Icon, estilo }) => (
        <div key={id} className={card + " flex items-start gap-3 p-4"}>
          <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-lg " + COLORES_MODULO[id]}><Icon aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">{titulo}</p>
            <p className={"mt-1 break-words text-lg font-bold leading-tight " + estilo}>{valor}</p>
            <p className="mt-1 break-words text-xs text-slate-500">{detalle}</p>
          </div>
        </div>
      ))}
    </section>

    {/* Cada tarjeta abre directamente el formulario que ya existe. */}
    <section aria-label="Módulos de configuración">
      <h2 className="mb-3 text-base font-bold text-slate-900 sm:text-lg">Configuración</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {disponibles.map(({ id, titulo, descripcion, Icon }) => (
          <button key={id} type="button" disabled={ocupado} onClick={() => onOpen(id)}
            className={card + " group flex min-h-[156px] flex-col items-start gap-3 p-4 text-left transition hover:border-teal-400 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-60 sm:p-5"}>
            <div className="flex w-full items-center justify-between gap-3">
              <span className={"flex h-11 w-11 items-center justify-center rounded-lg text-lg " + COLORES_MODULO[id]}><Icon aria-hidden="true" /></span>
              <FaChevronRight className="text-xs text-slate-400 transition group-hover:text-teal-700" aria-hidden="true" />
            </div>
            <div className="min-w-0 w-full">
              <h3 className="break-words text-sm font-bold text-slate-900 sm:text-base">{titulo}</h3>
              <p className="mt-1 text-xs text-slate-500">{descripcion}</p>
            </div>
            <p className="mt-auto w-full break-words border-t border-slate-100 pt-2 text-xs font-medium text-slate-600">{detalleModulo(id)}</p>
          </button>
        ))}
      </div>
    </section>
  </div>;
}

// ---------------------------------------------------------------------
// 7. Controlador principal. Las cargas y los guardados se serializan.
// ---------------------------------------------------------------------
function ModuloAgencia({ sesion }) {
  const navigate = useNavigate();
  const [panel, setPanel] = useState("inicio");
  const [datos, setDatos] = useState(null);
  const [base, setBase] = useState(null);
  const [form, setForm] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [ocupacion, setOcupacion] = useState("");
  const [progreso, setProgreso] = useState(null);
  const [certificado, setCertificado] = useState(null);
  const [cargandoFirma, setCargandoFirma] = useState(false);
  const [errorFirma, setErrorFirma] = useState("");
  const [revisionFirma, setRevisionFirma] = useState(0);
  const [reemplazar, setReemplazar] = useState(false);
  const [archivoFirma, setArchivoFirma] = useState(null);
  const [password, setPassword] = useState("");
  const [archivoLogo, setArchivoLogo] = useState(null);
  const montado = useRef(false);
  const consulta = useRef(0);
  const bloqueo = useRef(false);
  const salidaAutorizada = useRef(false);

  const cargar = useCallback(async () => {
    const n = ++consulta.current;
    setCargando(true); setError("");
    try {
      const a = extraerAgencia(await serviceAgencia.datosMiagencia(sesion.id), sesion.id);
      if (!montado.current || n !== consulta.current) return false;
      const f = normalizarForm(a);
      const resumen = resumenAgencia(a, sesion);
      setDatos(resumen); setBase(f); setForm(f);
      return { form: f, datos: resumen };
    } catch {
      if (montado.current && n === consulta.current) setError("No se pudo consultar la agencia. Vuelve a intentarlo.");
      return false;
    } finally {
      if (montado.current && n === consulta.current) setCargando(false);
    }
  }, [sesion]);

  useEffect(() => {
    montado.current = true;
    cargar();
    return () => { montado.current = false; consulta.current += 1; };
  }, [cargar]);

  const disponibles = useMemo(() => paneles.filter((p) => !p.permiso || (datos ? datos[p.permiso] : sesion[p.permiso])), [datos, sesion]);
  useEffect(() => {
    if (panel !== "inicio" && !disponibles.some((p) => p.id === panel)) setPanel("inicio");
  }, [disponibles, panel]);

  // Consultar la firma para el resumen y el formulario, nunca mostrar su clave.
  useEffect(() => {
    let vigente = true;
    if (!datos?.firma || cargando) {
      setCargandoFirma(false); setCertificado(null); setErrorFirma("");
      return () => { vigente = false; };
    }
    setCargandoFirma(true); setErrorFirma(""); setCertificado(null);
    serviceAgencia.validadFirmaElectronica(sesion.id).then((r) => {
      if (!vigente) return;
      const info = r?.data ?? r;
      if (!info || typeof info !== "object" || Array.isArray(info)) {
        setErrorFirma("La respuesta del certificado no tiene el formato esperado.");
      } else {
        setCertificado({ name: info.name, emitido: info.emitido, valido: info.valido, entidad: info.entidad });
      }
    }).catch(() => {
      if (vigente) setErrorFirma("No se pudo verificar el certificado. Comprueba su estado o actualízalo.");
    }).finally(() => { if (vigente) setCargandoFirma(false); });
    return () => { vigente = false; };
  }, [datos?.firma, sesion.id, revisionFirma, cargando]);

  const dirty = cambiosPanel(panel, base, form).length > 0;
  const hayPendientes = dirty || !!archivoFirma || !!password || !!archivoLogo;
  const ocupado = !!ocupacion || cargando;
  // Evitar perder un formulario o una carga al salir o recargar el navegador.
  useEffect(() => {
    if (!hayPendientes && !ocupacion) return undefined;
    const advertir = (e) => {
      if (salidaAutorizada.current) return;
      e.preventDefault(); e.returnValue = "";
    };
    window.addEventListener("beforeunload", advertir);
    return () => window.removeEventListener("beforeunload", advertir);
  }, [hayPendientes, ocupacion]);

  function cambiar(k, v) { setForm((prev) => prev ? { ...prev, [k]: v } : prev); }
  function limpiarFirma() { setArchivoFirma(null); setPassword(""); setReemplazar(false); }
  function resetPanel() {
    if (base) setForm((prev) => ({ ...prev, ...Object.fromEntries(camposPanel(panel).map((k) => [k, base[k]])) }));
    limpiarFirma(); setArchivoLogo(null); setProgreso(null);
  }
  async function confirmarDescartar() {
    if (!hayPendientes) return true;
    const r = await Swal.fire({
      title: "¿Descartar los cambios?",
      text: "Los cambios no guardados y los archivos seleccionados se perderán.",
      icon: "question", showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Continuar",
    });
    return r.isConfirmed;
  }
  async function cambiarPanel(id) {
    if (bloqueo.current || ocupado || panel === id || (id !== "inicio" && !disponibles.some((p) => p.id === id))) return;
    if (!await confirmarDescartar()) return;
    resetPanel(); setPanel(id);
  }
  async function recargar() {
    if (bloqueo.current || ocupado) return;
    if (!await confirmarDescartar()) return;
    resetPanel();
    await cargar();
  }
  async function salir() {
    if (bloqueo.current || ocupado) return;
    if (await confirmarDescartar()) navigate("/dashboard");
  }

  function iniciar(tipo) {
    if (bloqueo.current || ocupado || !datos) return false;
    bloqueo.current = true; setOcupacion(tipo); setProgreso(null);
    return true;
  }
  function finalizar() {
    bloqueo.current = false;
    if (montado.current) { setOcupacion(""); setProgreso(null); }
  }
  function onUploadProgress(e) {
    if (montado.current) setProgreso(e?.total > 0 ? Math.min(100, Math.round(e.loaded * 100 / e.total)) : null);
  }

  async function guardar(e) {
    e.preventDefault();
    if (!form || !base || !dirty || !iniciar("guardar")) return;
    let enviado = false;
    try {
      validarPanel(panel, form);
      const advertencia = SECUENCIAS[panel] ?
        "Numeración propuesta: " + secuenciaVista(form, SECUENCIAS[panel].campos) + ". Confirma que no se reutilicen secuencias." :
        "Se actualizarán los datos de este panel.";
      const r = await Swal.fire({ title: "¿Actualizar configuración?", text: advertencia, icon: "question", showCancelButton: true, confirmButtonText: "Guardar cambios", cancelButtonText: "Cancelar" });
      if (!r.isConfirmed) return;
      const fresco = extraerAgencia(await serviceAgencia.datosMiagencia(sesion.id), sesion.id);
      const payload = crearPayload(fresco, base, form, panel);
      // El endpoint histórico recibe todos los campos del formulario; la API
      // debe aplicar la autorización y proteger secuencias de cambios concurrentes.
      enviado = true;
      await serviceAgencia.editarAgenciaUsuarios(payload, sesion.id);
      const actualizado = await cargar();
      if (!actualizado) {
        await Swal.fire("Configuración enviada", "No se pudo volver a consultar. Recarga la agencia antes de guardar otra vez.", "warning");
        return;
      }
      const modificados = cambiosPanel(panel, base, form);
      if (modificados.some((k) => actualizado.form[k] !== valorVisible(k, payload[k]))) {
        await Swal.fire("Verifica la configuración", "El servidor respondió, pero uno o más campos no coinciden con los cambios enviados. Revisa los datos registrados antes de intentarlo de nuevo.", "warning");
        return;
      }
      const ok = await Swal.fire({
        title: "Datos actualizados",
        text: "Cierra la sesión y vuelve a ingresar para actualizar los datos que utiliza el token.",
        icon: "success", showCancelButton: true, confirmButtonText: "Cerrar sesión", cancelButtonText: "Continuar trabajando",
      });
      if (ok.isConfirmed) {
        salidaAutorizada.current = true;
        localStorage.removeItem("token");
        window.location.assign("/login");
      }
    } catch (err) {
      // No mostrar cuerpos de respuesta/URLs que podrían contener datos de firma.
      await Swal.fire(enviado ? "No se pudo confirmar el guardado" : "Verifica la configuración",
        enviado ? "Se consultarán los datos registrados antes de intentar nuevamente." : (err?.response ? "No se pudo consultar la agencia." : texto(err?.message) || "Revisa los datos."), "warning");
      if (enviado) await cargar();
    } finally {
      finalizar();
    }
  }

  function elegirArchivo(archivo, tipo) {
    if (!archivo || ocupado) return;
    try {
      validarArchivo(archivo, tipo);
      if (tipo === "firma") setArchivoFirma(archivo);
      else setArchivoLogo(archivo);
    } catch (e) {
      if (tipo === "firma") setArchivoFirma(null);
      else setArchivoLogo(null);
      Swal.fire("Archivo no válido", e.message, "warning");
    }
  }

  async function subirFirma(e) {
    e.preventDefault();
    if (!archivoFirma || !password || !iniciar("firma")) return;
    // La ruta del backend suministrado por el usuario incluye la clave en
    // un segmento de URL; es una compatibilidad explícita con Angular.
    // Recomendación: cambiar el backend para recibir pass en el multipart.
    let enviado = false;
    try {
      validarArchivo(archivoFirma, "firma");
      const r = await Swal.fire({
        title: "¿Subir certificado?",
        text: "Se reemplazará la firma actual. El servicio antiguo envía la clave en la ruta y podría registrarse en logs del servidor.",
        icon: "warning", showCancelButton: true, confirmButtonText: "Subir firma", cancelButtonText: "Cancelar",
      });
      if (!r.isConfirmed) return;
      const ruta = "agencias/subirFirma/" + encodeURIComponent(String(sesion.id)) + "/" + encodeURIComponent(password);
      setPassword("");
      enviado = true;
      await subirImagenesArchivos.subirFirma(archivoFirma, sesion.id, ruta, onUploadProgress);
      limpiarFirma(); setRevisionFirma((n) => n + 1);
      const confirmado = await cargar();
      const registrada = !!confirmado?.datos?.firma;
      await Swal.fire(registrada ? "Firma cargada" : "Carga enviada",
        registrada ? "Consulta la información del certificado." : "No se confirmó la firma registrada. Recarga antes de volver a cargar otro certificado.",
        registrada ? "success" : "warning");
    } catch {
      setPassword("");
      await Swal.fire("No se pudo confirmar la firma",
        enviado ? "Consulta el certificado registrado antes de volver a subirlo. No se muestra la contraseña ni la URL." : "Revisa el archivo seleccionado.", "warning");
      if (enviado) { limpiarFirma(); setRevisionFirma((n) => n + 1); await cargar(); }
    } finally { finalizar(); }
  }

  async function subirLogo(e) {
    e.preventDefault();
    if (!archivoLogo || !iniciar("logo")) return;
    let enviado = false;
    try {
      validarArchivo(archivoLogo, "logo");
      enviado = true;
      await subirImagenesArchivos.subirFoto(archivoLogo, sesion.id, "firebase_ima/" + encodeURIComponent(String(sesion.id)), onUploadProgress);
      setArchivoLogo(null);
      const confirmado = await cargar();
      const registrado = !!confirmado?.datos?.logo;
      await Swal.fire(registrado ? "Logo cargado correctamente" : "Carga enviada",
        registrado ? "La información de la agencia se actualizó." : "No se confirmó el logo registrado. Recarga antes de volver a subir un logo.",
        registrado ? "success" : "warning");
    } catch {
      await Swal.fire("No se pudo confirmar la carga", "Consulta el logo registrado antes de volver a intentarlo.", "warning");
      if (enviado) { setArchivoLogo(null); await cargar(); }
    } finally { finalizar(); }
  }

  const nombre = base?.razonSocial || sesion.razonSocial || "Mi agencia";
  let contenido;
  if (cargando) contenido = <div className={card}><Carga /></div>;
  else if (error || !datos || !form || !base) contenido = <div className={card + " space-y-3 p-5"}><Alerta error>{error || "No hay datos de la agencia."}</Alerta><button type="button" className={btn} onClick={cargar}><FaSyncAlt /> Reintentar</button></div>;
  else if (panel === "inicio") contenido = <DashboardAgencia datos={datos} base={base} nombre={nombre} disponibles={disponibles} certificado={certificado} cargandoFirma={cargandoFirma} errorFirma={errorFirma} ocupado={ocupado} onOpen={cambiarPanel} />;
  else if (panel === "general") contenido = <PanelGeneral form={form} cambiar={cambiar} dirty={dirty} ocupado={ocupado} onSave={guardar} reset={resetPanel} />;
  else if (SECUENCIAS[panel] && disponibles.some((p) => p.id === panel)) contenido = <PanelSecuencia panel={panel} form={form} cambiar={cambiar} dirty={dirty} ocupado={ocupado} onSave={guardar} reset={resetPanel} />;
  else if (panel === "firma") contenido = <PanelFirma datos={datos} certificado={certificado} cargandoFirma={cargandoFirma} errorFirma={errorFirma} reemplazar={reemplazar} setReemplazar={setReemplazar} archivo={archivoFirma} elegir={(f) => elegirArchivo(f, "firma")} password={password} setPassword={setPassword} ocupado={ocupado} progreso={progreso} enviar={subirFirma} limpiar={limpiarFirma} revalidar={() => setRevisionFirma((n) => n + 1)} />;
  else if (panel === "logo") contenido = <PanelLogo datos={datos} archivo={archivoLogo} elegir={(f) => elegirArchivo(f, "logo")} ocupado={ocupado} progreso={progreso} enviar={subirLogo} limpiar={() => setArchivoLogo(null)} />;

  return <div className="min-h-screen min-w-0 bg-slate-100 text-slate-800">
    <nav className="flex flex-wrap items-center justify-between gap-3 bg-[#142234] px-4 py-4 text-slate-100 sm:px-6">
      <h1 className="flex items-center gap-2 text-sm font-bold uppercase"><FaBuilding /> Configuración de mi empresa</h1>
      <button type="button" onClick={salir} disabled={ocupado} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20 disabled:opacity-50"><FaArrowLeft /> Menú principal</button>
    </nav>
    <main className="mx-auto max-w-[1450px] space-y-4 p-3 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        {panel === "inicio" ? (
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Configuración de agencia</h2>
        ) : (
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <button type="button" className={btn} onClick={() => cambiarPanel("inicio")} disabled={ocupado}>
              <FaArrowLeft /> Volver a configuración
            </button>
            <span className="min-w-0 break-words text-sm font-semibold text-slate-600">{nombre}</span>
          </div>
        )}
        <button type="button" className={btn} onClick={recargar} disabled={ocupado}><FaSyncAlt /> Recargar datos</button>
      </header>
      <div className="min-w-0" aria-busy={ocupado}>{contenido}</div>
    </main>
  </div>;
}

// ---------------------------------------------------------------------
// 8. Entrada del componente. Compatible con ProtectedRoute del proyecto.
// ---------------------------------------------------------------------
export default function ConfiguracionAgencia() {
  const navigate = useNavigate();
  const [sesion] = useState(leerSesion);
  if (!sesion) return <div className="m-4 rounded-xl border border-slate-200 bg-white p-6 text-center"><FaExclamationTriangle className="mx-auto mb-2 text-xl text-amber-500" /><h1 className="font-bold">Sesión no disponible</h1><p className="mb-3 text-sm text-slate-500">Inicia sesión para configurar tu agencia.</p><button type="button" className={primary} onClick={() => navigate("/login")}>Iniciar sesión</button></div>;
  return <ModuloAgencia key={sesion.id} sesion={sesion} />;
}
