// QSoft - Panel administrador global de agencias y usuarios.
// React JS + Tailwind CSS + React Icons + SweetAlert2.
// Reutiliza ServiceAgencia y el token autenticado del proyecto.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import Swal from "sweetalert2";
import Spinner from "../../componets/Spinner.js";
import { serviceAgencia } from "../../services/ServiceAgencia";
import { serviceUsuario as serviceUsuarioApi } from "../../services/ServiceUsuario";
import {
  FaArrowLeft, FaBuilding, FaPlus, FaSearch, FaSyncAlt, FaEdit,
  FaUsers, FaKey, FaDownload, FaFileInvoice, FaShieldAlt, FaFlask,
  FaTimes, FaChevronLeft, FaChevronRight, FaSave, FaTruck,
  FaExclamationTriangle, FaSlidersH, FaCheck,
} from "react-icons/fa";

// 1. Contrato de datos: se conservan los nombres del backend Angular.
const GENERAL = [
  "razonSocial", "nombreComercial", "ruc", "direccionMatriz", "direccionSucursal",
  "telefono", "ambiente", "tipoEmision", "opt2", "FechaInicio", "valor",
];
const MODULOS = [
  ["contabilidad", "Contabilidad"],
  ["modoR", "Modo restaurante"],
  ["manuAuto", "Facturación electrónica"],
  ["offline", "Facturación offline"],
  ["adicional1", "Agenda"],
  ["adicional2", "Retenciones"],
  ["optRemision", "Guías de remisión"],
];
const SECUENCIAS = [
  { id: "factura", titulo: "Facturación", Icon: FaFileInvoice, campos: ["estab", "ptoemision", "secuencia"] },
  { id: "retencion", titulo: "Retenciones", Icon: FaFileInvoice, campos: ["Restab", "Rptoemision", "Rsecuencia"] },
  { id: "remision", titulo: "Guías de remisión", Icon: FaTruck, campos: ["Remisionestab", "Remisionptoemision", "RemisionRsecuencia"] },
];
const BOOL = new Set(MODULOS.map(([k]) => k));
const CODIGOS = new Set(SECUENCIAS.flatMap(({ campos }) => campos.slice(0, 2)));
const CONTADORES = new Set(SECUENCIAS.map(({ campos }) => campos[2]));
const EDITABLES = [...GENERAL, ...BOOL, ...SECUENCIAS.flatMap(({ campos }) => campos)];
// Estos campos se conservan solo si existen en la lectura fresca del PUT legado.
// La contraseña de la firma nunca se coloca en el formulario ni en el estado.
const LEGADO = ["firma", "pass", "logo"];
const texto = (v) => v == null ? "" : String(v);
const flag = (v) => v === true || v === 1 || ["true", "1", "si", "sí", "s"].includes(texto(v).trim().toLowerCase());
const tiene = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const normalizarBusqueda = (v) => texto(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const card = "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm";
const input = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const dinero = (v) => v == null || texto(v).trim() === "" || !Number.isFinite(Number(v)) ? "—" : new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" }).format(Number(v));


  function sesionAdmin(rolesPermitidos = ["ADMIN"]) {
  try {
    const token = localStorage.getItem("token");

    if (!token) return null;

    const d = jwtDecode(token);

    const roles = Array.isArray(d.roles) ? d.roles : [];

    // Verificar los roles del usuario.
    const autorizado = roles.some((rol) =>
      rolesPermitidos.includes(rol)
    );

    if (autorizado && d.usuarioId != null) {
      return {
        id: d.usuarioId,
        nombre: d.usuarioname,
      };
    }

    return null;

  } catch (error) {
    console.error("Error al verificar los roles:", error);
    return null;
  }
}


 

function listaRespuesta(res, clave) {
  const data = res?.data ?? res;
  const lista = Array.isArray(data) ? data : data?.[clave];
  if (!Array.isArray(lista)) throw new Error("Formato de respuesta inesperado");
  return lista;
}
function normalizar(campo, v) {
  if (BOOL.has(campo)) return flag(v);
  const t = texto(v);
  if (CODIGOS.has(campo) && /^\d{1,3}$/.test(t)) return t.padStart(3, "0");
  return t;
}
function nuevaAgencia() {
  const f = Object.fromEntries(EDITABLES.map((k) => [k, BOOL.has(k) ? false : CONTADORES.has(k) ? "0" : ""]));
  return { ...f, id: 0, ambiente: "PRUEBAS", tipoEmision: "NORMAL", opt2: "NO", manuAuto: true, valor: "0" };
}
function formaAgencia(a) {
  return { id: a.id, ...Object.fromEntries(EDITABLES.map((k) => [k, normalizar(k, a[k])])) };
}
function agenciaVisible(a) {
  // Nunca guardar pass, firma en base64 u otros secretos de la respuesta.
  const f = formaAgencia(a);
  for (const k of BOOL) if (a[k] == null || a[k] === "") f[k] = null;
  return { ...f, firmaRegistrada: !!texto(a.firma).trim(), logoRegistrado: !!texto(a.logo).trim() };
}
function usuarioVisible(u, agenciaFallback = "") {
  const a = u.agencia;
  const agenciaId = (a && typeof a === "object" ? a.id : a) ?? u.agenciumId ?? u.agenciaId ?? agenciaFallback;
  return { id: u.id, nombre: texto(u.nombre), apellido: texto(u.apellido), cedula: texto(u.cedula),
    telefono: texto(u.telefono), direccion: texto(u.direccion), email: texto(u.email),
    agenciaId: texto(agenciaId), agenciaNombre: texto(a && typeof a === "object" ? a.razonSocial || a.nombreComercial : ""),
    activo: u.activo == null ? null : flag(u.activo) };
}
function nombreAgencia(a) { return a?.nombreComercial || a?.razonSocial || "Agencia"; }
function coincideAgencia(a, q) {
  const cadena = normalizarBusqueda([a.razonSocial, a.nombreComercial, a.ruc, a.telefono, a.id].join(" "));
  return normalizarBusqueda(q).trim().split(/\s+/).every((p) => cadena.includes(p));
}
function secuenciaVista(a, campos = SECUENCIAS[0].campos) {
  const [estab, pto, numero] = campos.map((c) => texto(a[c]));
  return /^\d{3}$/.test(estab) && /^\d{3}$/.test(pto) && /^\d{1,9}$/.test(numero)
    ? [estab, pto, numero.padStart(9, "0")].join("-") : "Sin configurar";
}
function fecha(v) {
  if (!v) return "No informado";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "No informado" : new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" }).format(d);
}
function estadoCertificado(info, ahora = Date.now()) {
  const inicio = info?.emitido ? new Date(info.emitido).getTime() : NaN;
  const fin = info?.valido ? new Date(info.valido).getTime() : NaN;
  if (!Number.isFinite(fin)) return ["Vigencia no informada", "neutral"];
  if (Number.isFinite(inicio) && inicio > ahora) return ["Aún no vigente", "amber"];
  if (fin <= ahora) return ["Vencido", "red"];
  if (fin - ahora <= 30 * 86400000) return ["Vence pronto", "amber"];
  return ["Vigente por fecha", "green"];
}
function validar(f, base) {
  for (const [k, etiqueta] of [["razonSocial", "razón social"], ["nombreComercial", "nombre comercial"], ["direccionMatriz", "dirección matriz"], ["direccionSucursal", "dirección sucursal"]]) {
    if (!texto(f[k]).trim()) return { tab: "general", mensaje: "Completa " + etiqueta + "." };
  }
  if (!/^\d{13}$/.test(f.ruc.trim())) return { tab: "general", mensaje: "El RUC debe tener 13 dígitos." };
  if (!["PRUEBAS", "PRODUCCION"].includes(f.ambiente) || f.tipoEmision !== "NORMAL") return { tab: "general", mensaje: "Selecciona el ambiente y tipo de emisión." };
  if (f.opt2 && !["SI", "NO"].includes(f.opt2)) return { tab: "general", mensaje: "Selecciona la opción de imágenes." };
  if (f.valor !== "" && (!/^\d+(\.\d{1,2})?$/.test(f.valor) || !Number.isFinite(Number(f.valor)))) return { tab: "general", mensaje: "El valor debe ser un número no negativo con hasta dos decimales." };
  for (const { id, campos, titulo } of SECUENCIAS) {
    const [a, b, c] = campos.map((k) => texto(f[k]).trim());
    // El Angular permitía secuenciales sin configurar. Al editar no bloquear
    // configuraciones antiguas que el administrador no está modificando.
    if (base && campos.every((k) => f[k] === base[k])) continue;
    if (!a && !b && (!c || Number(c) === 0)) continue;
    if (!/^\d{3}$/.test(a) || !/^\d{3}$/.test(b) || !/^\d{1,9}$/.test(c)) return { tab: id, mensaje: titulo + ": ingresa establecimiento y punto de emisión de 3 dígitos, y secuencial de 1 a 9 dígitos." };
  }
  return null;
}
function camposCambiados(base, f) { return EDITABLES.filter((k) => f[k] !== base[k]); }
function valorApi(k, f, anterior) {
  if (BOOL.has(k)) return !!f[k];
  const v = texto(f[k]).trim();
  if (["razonSocial", "nombreComercial", "direccionMatriz", "direccionSucursal"].includes(k)) return v.toUpperCase();
  if ((k === "valor" || CONTADORES.has(k)) && typeof anterior === "number") return Number(v || 0);
  return v;
}
function payloadNuevo(f) {
  const p = { id: 0, firma: "", pass: "", logo: "" };
  for (const k of EDITABLES) p[k] = valorApi(k, f, k === "valor" || CONTADORES.has(k) ? 0 : undefined);
  return p;
}
function payloadEditar(fresco, base, form) {
  // El PUT original envía un objeto completo. Releer y conservar todos los
  // campos no editados, incluidas secuencias actualizadas por otros terminales.
  if (texto(fresco.id) !== texto(base.id)) throw new Error("Agencia no coincide");
  const cambios = camposCambiados(base, form);
  if (cambios.some((k) => normalizar(k, fresco[k]) !== base[k])) throw new Error("CONFLICTO");
  const p = { id: fresco.id };
  for (const k of [...EDITABLES, ...LEGADO]) if (tiene(fresco, k)) p[k] = fresco[k];
  for (const k of cambios) p[k] = valorApi(k, form, fresco[k]);
  return p;
}

// 2. Componentes visuales reutilizables.
const colores = {
  green: "bg-teal-50 text-teal-800", blue: "bg-blue-50 text-blue-700",
  amber: "bg-amber-50 text-amber-800", red: "bg-red-50 text-red-700",
  neutral: "bg-slate-100 text-slate-600",
};
function Badge({ children, color = "neutral" }) {
  return <span className={"inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold " + colores[color]}>{children}</span>;
}
function Ambiente({ value }) {
  return <Badge color={value === "PRODUCCION" ? "green" : value === "PRUEBAS" ? "amber" : "neutral"}>{value === "PRODUCCION" ? "Producción" : value === "PRUEBAS" ? "Pruebas" : value || "No informado"}</Badge>;
}
function EstadoBool({ value, si = "Sí", no = "No" }) {
  return <Badge color={value == null ? "neutral" : value ? "green" : "neutral"}>{value == null ? "No informado" : value ? si : no}</Badge>;
}
function Carga({ textoCarga = "Cargando información..." }) {
  return <div role="status" className="flex min-h-[140px] flex-col items-center justify-center gap-3 p-5 text-sm text-slate-600"><Spinner size="lg" text={textoCarga} /></div>;
}
function Vacio({ titulo, detalle }) {
  return <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 p-6 text-center"><FaBuilding className="text-3xl text-slate-300" /><h3 className="font-bold text-slate-700">{titulo}</h3>{detalle && <p className="text-sm text-slate-500">{detalle}</p>}</div>;
}
function Resumen({ Icon, label, value, tone }) {
  return <div className={card + " flex min-h-[95px] items-center gap-3 p-4"}>
    <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg " + colores[tone]}><Icon aria-hidden="true" /></span>
    <div className="min-w-0"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</p></div>
  </div>;
}
function IconButton({ Icon, title, clase, disabled, onClick }) {
  return <button type="button" title={title} aria-label={title} disabled={disabled} onClick={onClick}
    className={"inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-slate-100 text-base transition hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-30 " + clase}><Icon aria-hidden="true" /></button>;
}
// Modal fijo responsive, con scroll interno, sin Bootstrap ni jQuery.
function Modal({ titulo, subtitulo, children, onClose, busy = false, ancho = "max-w-5xl" }) {
  const panel = useRef(null);
  const cerrar = useRef(onClose); cerrar.current = onClose;
  const ocupado = useRef(busy); ocupado.current = busy;
  useEffect(() => {
    const original = document.activeElement;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    function key(e) {
      if (Swal.isVisible()) return;
      if (e.key === "Escape" && !ocupado.current) { e.preventDefault(); cerrar.current(); }
      if (e.key === "Tab") {
        const nodos = [...(panel.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]') || [])].filter((n) => n.getClientRects().length);
        if (!nodos.length) { e.preventDefault(); return; }
        if (e.shiftKey && (document.activeElement === nodos[0] || !nodos.includes(document.activeElement))) { e.preventDefault(); nodos[nodos.length - 1].focus(); }
        else if (!e.shiftKey && (document.activeElement === nodos[nodos.length - 1] || !nodos.includes(document.activeElement))) { e.preventDefault(); nodos[0].focus(); }
      }
    }
    document.addEventListener("keydown", key);
    return () => { document.body.style.overflow = scroll; document.removeEventListener("keydown", key); if (original?.isConnected) original.focus(); };
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-5">
      <section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titulo} className={"flex max-h-[94dvh] w-full min-w-0 flex-col overflow-hidden rounded-xl bg-white shadow-2xl outline-none " + ancho}>
        <header className="flex shrink-0 items-start justify-between gap-3 bg-[#142234] px-4 py-4 text-white sm:px-5">
          <div className="min-w-0"><h2 className="break-words text-base font-bold sm:text-lg">{titulo}</h2>{subtitulo && <p className="mt-1 break-words text-xs text-slate-300">{subtitulo}</p>}</div>
          <button type="button" aria-label="Cerrar ventana" disabled={busy} onClick={onClose} className="rounded-lg bg-white/10 p-3 hover:bg-white/20 disabled:opacity-50"><FaTimes /></button>
        </header>
        {children}
      </section>
    </div>, document.body
  );
}
function Campo({ label, campo, form, cambiar, tipo = "text", opciones, required = false, disabled = false, ...props }) {
  const attrs = { className: input, value: form[campo] ?? "", onChange: (e) => cambiar(campo, e.target.value), required, disabled, ...props };
  return <label className="block min-w-0 space-y-1"><span className="text-xs font-semibold text-slate-600">{label}{required && <span className="ml-1 text-red-500">*</span>}</span>
    {opciones ? <select {...attrs}>{opciones.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select> : <input {...attrs} type={tipo} />}
  </label>;
}
function Toggle({ label, value, change, disabled }) {
  return <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
    <span>{label}</span><input type="checkbox" checked={!!value} disabled={disabled} onChange={(e) => change(e.target.checked)} className="h-5 w-5 shrink-0 accent-teal-700" />
  </label>;
}

// 3. Formulario de creación/edición con los cuatro paneles Angular.
function FormularioAgencia({ editor, busy, onSave, onClose }) {
  const [form, setForm] = useState(() => editor.base ? { ...editor.base } : nuevaAgencia());
  const [tab, setTab] = useState("general");
  const dirty = camposCambiados(editor.base || nuevaAgencia(), form).length > 0;
  const tabs = [{ id: "general", titulo: "Información general", Icon: FaBuilding }, ...SECUENCIAS];
  const actual = SECUENCIAS.find((s) => s.id === tab);
  const IconSecuencia = actual?.Icon;
  function cambiar(k, v) { setForm((prev) => ({ ...prev, [k]: v })); }
  async function cerrar() {
    if (busy) return;
    if (dirty) {
      const r = await Swal.fire({ icon: "question", title: "¿Descartar los cambios?", text: "Los cambios no guardados se perderán.", showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Continuar editando" });
      if (!r.isConfirmed) return;
    }
    onClose();
  }
  async function grabar(e) {
    e.preventDefault();
    if (busy) return;
    const error = validar(form, editor.base);
    if (error) { setTab(error.tab); await Swal.fire("Revisa los datos", error.mensaje, "warning"); return; }
    if (editor.base && !dirty) return;
    // Cambiar secuenciales/ambiente de una agencia ya existente requiere aviso.
    if (editor.base && camposCambiados(editor.base, form).some((k) => CODIGOS.has(k) || CONTADORES.has(k) || k === "ambiente")) {
      const r = await Swal.fire({ title: "¿Cambiar configuración de emisión?", text: "Verifica los secuenciales y el ambiente para evitar comprobantes duplicados o emitidos en el ambiente incorrecto.", icon: "warning", showCancelButton: true, confirmButtonText: "Guardar cambios", cancelButtonText: "Cancelar" });
      if (!r.isConfirmed) return;
    }
    await onSave(form, editor.base);
  }
  const props = { form, cambiar, disabled: busy };
  return <Modal titulo={editor.base ? "Editar local comercial" : "Nuevo local comercial"} subtitulo={editor.base ? nombreAgencia(editor.base) : undefined} onClose={cerrar} busy={busy}>
    <form noValidate onSubmit={grabar} className="flex min-h-0 flex-1 flex-col">
      <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-slate-200 bg-slate-50 p-2 sm:grid-cols-4 sm:p-3" aria-label="Secciones de configuración">
        {tabs.map(({ id, titulo, Icon }) => <button key={id} type="button" aria-pressed={tab === id} disabled={busy} onClick={() => setTab(id)} className={"flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 py-2 text-xs font-semibold sm:text-sm " + (tab === id ? "bg-[#142234] text-white" : "bg-white text-slate-600 hover:bg-slate-100")}><Icon className="shrink-0" />{titulo}</button>)}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        {tab === "general" ? <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo label="Razón social" campo="razonSocial" required {...props} />
            <Campo label="Nombre comercial" campo="nombreComercial" required {...props} />
            <Campo label="Dirección matriz" campo="direccionMatriz" required {...props} />
            <Campo label="Dirección sucursal" campo="direccionSucursal" required {...props} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Campo label="RUC" campo="ruc" required inputMode="numeric" maxLength={13} {...props} />
            <Campo label="Teléfono" campo="telefono" tipo="tel" {...props} />
            <Campo label="Ambiente" campo="ambiente" required opciones={[["", "Seleccionar"], ["PRUEBAS", "Pruebas"], ["PRODUCCION", "Producción"]]} {...props} />
            <Campo label="Tipo de emisión" campo="tipoEmision" required opciones={[["", "Seleccionar"], ["NORMAL", "Normal"]]} {...props} />
            <Campo label="Fecha de registro" campo="FechaInicio" placeholder="Fecha de inicio" {...props} />
            <Campo label="Valor (USD)" campo="valor" inputMode="decimal" {...props} />
            <Campo label="Imágenes" campo="opt2" opciones={[["", "No informado"], ["SI", "Sí"], ["NO", "No"]]} {...props} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900"><FaSlidersH className="text-teal-700" /> Módulos y opciones</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {MODULOS.map(([k, label]) => <Toggle key={k} label={label} value={form[k]} change={(v) => cambiar(k, v)} disabled={busy} />)}
            </div>
          </div>
        </div> : actual && <div className="space-y-4">
          <div className="rounded-lg border border-teal-200 bg-teal-50 p-4">
            <h3 className="flex items-center gap-2 font-bold text-teal-900"><IconSecuencia />{actual.titulo}</h3>
            <p className="mt-1 text-sm text-teal-800">Establecimiento, punto de emisión y secuencial.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {actual.campos.map((k, i) => <Campo key={k} label={["Establecimiento", "Punto de emisión", "Secuencial"][i]} campo={k} inputMode="numeric" maxLength={i === 2 ? 9 : 3} {...props} />)}
          </div>
          <div className="rounded-lg bg-slate-100 p-4"><p className="text-xs text-slate-500">Secuencial configurado</p><p className="mt-1 break-all font-mono text-lg font-bold text-slate-900">{secuenciaVista(form, actual.campos)}</p></div>
        </div>}
      </div>
      <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 bg-white p-3 sm:px-6">
        <button type="button" className={button} onClick={cerrar} disabled={busy}>Cancelar</button>
        <button type="submit" className={primary} disabled={busy || (!!editor.base && !dirty)}><FaSave />{busy ? "Guardando..." : "Guardar información"}</button>
      </footer>
    </form>
  </Modal>;
}

// 4. Acciones por agencia y presentación adaptable.
function Acciones({ a, busy, editar, usuarios, firma, descargar, permitirDescargaFirma }) {
  return <div className="flex flex-wrap items-center gap-1.5">
    <IconButton Icon={FaEdit} title={"Editar " + nombreAgencia(a)} clase="text-amber-600" disabled={busy} onClick={() => editar(a)} />
    <IconButton Icon={FaUsers} title="Ver usuarios" clase="text-blue-700" disabled={busy} onClick={() => usuarios(a)} />
    <IconButton Icon={FaKey} title="Consultar firma electrónica" clase="text-slate-700" disabled={busy || !a.firmaRegistrada} onClick={() => firma(a)} />
    {permitirDescargaFirma && <IconButton Icon={FaDownload} title="Descargar firma .p12" clase="text-teal-700" disabled={busy || !a.firmaRegistrada} onClick={() => descargar(a)} />}
  </div>;
}
function TablaAgencias({ agencias, acciones }) {
  return <>
    <div className="hidden overflow-x-auto lg:block">
      <table className="w-full min-w-[1120px] text-left text-sm">
        <thead className="bg-slate-100 text-xs uppercase text-slate-600">
          <tr>{["Local comercial / RUC", "Teléfono", "Ambiente / emisión", "Secuencial factura", "Configuración", "Firma", "Valor", "Acciones"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-bold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {agencias.map((a) => <tr key={a.id} className="align-middle hover:bg-slate-50">
            <td className="max-w-[260px] px-4 py-3"><p className="break-words font-bold text-slate-900">{nombreAgencia(a)}</p>{a.razonSocial !== a.nombreComercial && <p className="mt-0.5 break-words text-xs text-slate-600">{a.razonSocial}</p>}<p className="mt-1 text-xs tabular-nums text-slate-500">{a.ruc || "Sin RUC"}</p></td>
            <td className="px-4 py-3 text-slate-600">{a.telefono || "—"}</td>
            <td className="px-4 py-3"><Ambiente value={a.ambiente} /><p className="mt-1 text-xs text-slate-500">{a.tipoEmision || "—"} · {a.offline == null ? "Modo no informado" : a.offline ? "Offline" : "Online"}</p></td>
            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">{secuenciaVista(a)}</td>
            <td className="px-4 py-3"><div className="flex flex-wrap gap-1"><EstadoBool value={a.manuAuto} si="Electrónica" no="No electrónica" /><EstadoBool value={a.contabilidad} si="Contabilidad" no="Sin contabilidad" /><EstadoBool value={a.opt2 === "SI" ? true : a.opt2 === "NO" ? false : null} si="Imágenes" no="Sin imágenes" /></div></td>
            <td className="px-4 py-3"><EstadoBool value={a.firmaRegistrada} si="Registrada" no="Sin firma" /></td>
            <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">{dinero(a.valor)}</td>
            <td className="px-4 py-3"><Acciones a={a} {...acciones} /></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:hidden">
      {agencias.map((a) => <article key={a.id} className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-bold text-slate-900">{nombreAgencia(a)}</h3><p className="break-words text-xs text-slate-500">{a.razonSocial} · {a.ruc}</p></div><Ambiente value={a.ambiente} /></div>
        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div><dt className="text-slate-500">Teléfono</dt><dd className="mt-0.5 font-medium">{a.telefono || "—"}</dd></div>
          <div><dt className="text-slate-500">Emisión</dt><dd className="mt-0.5 font-medium">{a.tipoEmision || "—"} · {a.offline == null ? "Modo no informado" : a.offline ? "Offline" : "Online"}</dd></div>
          <div className="col-span-2"><dt className="text-slate-500">Secuencial</dt><dd className="mt-0.5 break-all font-mono">{secuenciaVista(a)}</dd></div>
          <div><dt className="text-slate-500">Valor</dt><dd className="mt-0.5 font-bold">{dinero(a.valor)}</dd></div>
          <div><dt className="text-slate-500">Firma</dt><dd className="mt-1"><EstadoBool value={a.firmaRegistrada} si="Registrada" no="Sin firma" /></dd></div>
        </dl>
        <div className="flex flex-wrap gap-1"><EstadoBool value={a.manuAuto} si="Electrónica" no="No electrónica" /><EstadoBool value={a.contabilidad} si="Contabilidad" no="Sin contabilidad" /><EstadoBool value={a.opt2 === "SI" ? true : a.opt2 === "NO" ? false : null} si="Imágenes" no="Sin imágenes" /></div>
        <div className="border-t border-slate-200 pt-3"><Acciones a={a} {...acciones} /></div>
      </article>)}
    </div>
  </>;
}

// 5. Administración de usuarios: búsquedas reales, edición y seguridad.
// Nunca se copia el hash/contraseña que eventualmente devuelva el servidor.
const CAMPOS_USUARIO = ["cedula", "nombre", "apellido", "telefono", "direccion", "email", "agencia"];
function formaUsuario(u, agenciaInicial = "") {
  return { id: u?.id ?? 0, cedula: texto(u?.cedula), nombre: texto(u?.nombre),
    apellido: texto(u?.apellido), telefono: texto(u?.telefono), direccion: texto(u?.direccion),
    email: texto(u?.email), agencia: texto(u?.agenciaId ?? agenciaInicial), password: "", activo: u?.activo ?? true };
}
function coincideUsuario(u, q) {
  const cadena = normalizarBusqueda([u.nombre, u.apellido, u.cedula, u.email].join(" "));
  return normalizarBusqueda(q).trim().split(/\s+/).every((p) => cadena.includes(p));
}
function validarUsuario(f, agencias, nuevo) {
  for (const [k, label] of [["cedula", "identificación"], ["nombre", "nombres"], ["apellido", "apellidos"], ["telefono", "teléfono"]]) {
    if (!texto(f[k]).trim()) return "Completa " + label + ".";
  }
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return "Ingresa un correo electrónico válido.";
  if (!agencias.some((a) => texto(a.id) === f.agencia)) return "Selecciona una agencia válida.";
  if (nuevo && (f.password.length < 8 || !f.password.trim())) return "La contraseña debe tener al menos 8 caracteres.";
  return "";
}
function datosUsuario(f, agencias, nuevo) {
  const agencia = agencias.find((a) => texto(a.id) === f.agencia);
  if (!agencia) throw new Error("AGENCIA");
  const p = { id: f.id, cedula: f.cedula.trim(), nombre: f.nombre.trim(), apellido: f.apellido.trim(),
    telefono: f.telefono.trim(), direccion: f.direccion.trim(), email: f.email.trim(), agencia: agencia.id };
  if (nuevo) { p.password = f.password; p.activo = true; }
  else if (f.activo != null) p.activo = f.activo;
  return p;
}
function combinarUsuario(fresco, base, form, agencias) {
  if (texto(fresco.id) !== texto(base.id)) throw new Error("CONFLICTO");
  const actual = formaUsuario(fresco);
  if (texto(base.agenciaId) !== texto(fresco.agenciaId)) throw new Error("CONFLICTO");
  const anterior = formaUsuario(base);
  const cambios = CAMPOS_USUARIO.filter((k) => form[k] !== anterior[k]);
  if (cambios.some((k) => actual[k] !== anterior[k])) throw new Error("CONFLICTO");
  const siguiente = { ...actual };
  for (const k of cambios) siguiente[k] = form[k];
  // Preserva el estado del usuario que devolvió la última lectura.
  siguiente.activo = fresco.activo;
  return datosUsuario(siguiente, agencias, false);
}

function FormularioUsuario({ editor, agencias, sesion, busy, onClose, onSave }) {
  const nuevo = !editor.base;
  const [form, setForm] = useState(() => formaUsuario(editor.base, editor.agencia));
  const original = formaUsuario(editor.base, editor.agencia);
  const dirty = Object.keys(original).some((k) => original[k] !== form[k]);
  const propio = !nuevo && texto(editor.base.id) === texto(sesion.id);
  const [confirmacion, setConfirmacion] = useState("");
  const cambiar = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  async function cerrar() {
    if (busy) return;
    if (dirty || confirmacion) {
      const r = await Swal.fire({ title: "¿Descartar los cambios?", icon: "question", showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Continuar" });
      if (!r.isConfirmed) return;
    }
    onClose();
  }
  async function guardar(e) {
    e.preventDefault();
    if (busy) return;
    const error = validarUsuario(form, agencias, nuevo);
    if (error) { await Swal.fire("Revisa los datos", error, "warning"); return; }
    if (nuevo && form.password !== confirmacion) { await Swal.fire("Las contraseñas no coinciden", "Verifica la confirmación.", "warning"); return; }
    if (!nuevo && !dirty) return;
    if (!nuevo && form.agencia !== original.agencia) {
      const r = await Swal.fire({ title: "¿Cambiar la agencia del usuario?", text: propio ? "Cambiarás la agencia de tu propia cuenta. Vuelve a iniciar sesión después del cambio para actualizar los datos del token." : "El usuario pasará a pertenecer a la agencia seleccionada.", icon: "warning", showCancelButton: true, confirmButtonText: "Cambiar agencia", cancelButtonText: "Cancelar" });
      if (!r.isConfirmed) return;
    }
    await onSave(form, editor.base);
    if (nuevo) { setForm((f) => ({ ...f, password: "" })); setConfirmacion(""); }
  }
  const props = { form, cambiar, disabled: busy };
  return <Modal titulo={nuevo ? "Añadir usuario" : "Editar usuario"} subtitulo={nuevo ? undefined : editor.base.nombre + " " + editor.base.apellido} onClose={cerrar} busy={busy} ancho="max-w-3xl">
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={guardar} noValidate>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Campo label="Cédula / identificación" campo="cedula" required {...props} />
          <Campo label="Teléfono" campo="telefono" tipo="tel" required {...props} />
          <Campo label="Nombres" campo="nombre" required {...props} />
          <Campo label="Apellidos" campo="apellido" required {...props} />
          <div className="sm:col-span-2"><Campo label="Dirección" campo="direccion" {...props} /></div>
          <Campo label="Correo electrónico" campo="email" tipo="email" {...props} />
          <Campo label="Agencia" campo="agencia" required opciones={[["", "Selecciona una agencia"], ...agencias.map((a) => [texto(a.id), a.razonSocial || nombreAgencia(a)])]} {...props} disabled={busy} />
        </div>
        {nuevo ? <section className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><FaKey className="text-teal-700" /> Credenciales de acceso</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo label="Contraseña" campo="password" tipo="password" autoComplete="new-password" required {...props} />
            <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Confirmar contraseña</span><input className={input} type="password" autoComplete="new-password" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} disabled={busy} required /></label>
          </div>
          <p className="mt-2 text-xs text-slate-500">Mínimo 8 caracteres. El usuario se creará activo.</p>
        </section> : <p className="rounded-lg bg-slate-100 p-3 text-xs text-slate-600">La edición no cambia la contraseña. Usa la acción de restablecimiento para asignar una nueva.</p>}
      </div>
      <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 p-3 sm:p-4">
        <button className={button} type="button" onClick={cerrar} disabled={busy}>Cancelar</button>
        <button className={primary} type="submit" disabled={busy || (!nuevo && !dirty)}><FaSave /> {busy ? "Guardando..." : "Guardar usuario"}</button>
      </footer>
    </form>
  </Modal>;
}
function AccionesUsuario({ u, busy, editar, cambiarEstado, reset }) {
  return <div className="flex flex-wrap gap-1.5">
    <IconButton Icon={FaEdit} title="Editar usuario" clase="text-amber-600" disabled={busy} onClick={() => editar(u)} />
    <IconButton Icon={u.activo ? FaTimes : FaCheck} title={u.activo ? "Desactivar usuario" : "Activar usuario"} clase={u.activo ? "text-red-600" : "text-teal-700"} disabled={busy || u.activo == null} onClick={() => cambiarEstado(u)} />
    <IconButton Icon={FaKey} title="Restablecer contraseña" clase="text-slate-700" disabled={busy} onClick={() => reset(u)} />
  </div>;
}

function PanelUsuarios({ sesion, agencias, agenciaInicial, cargandoAgencias, errorAgencias, servicioUsuario, busy, empezar, terminar, activarOInactivarUsuario }) {
  const [textoBuscar, setTextoBuscar] = useState("");
  const [agenciaFiltro, setAgenciaFiltro] = useState(texto(agenciaInicial));
  const [estadoFiltro, setEstadoFiltro] = useState("todos");
  const [lista, setLista] = useState([]);
  const [consultaRealizada, setConsultaRealizada] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);
  const criterio = useRef(null);
  const version = useRef({ valor: 0 });
  const montado = useRef(false);

  const consultar = useCallback(async (c) => {
    let respuesta;
    if (c.tipo === "agencia") respuesta = await serviceAgencia.usuariosAgencia(c.agencia);
    else if (c.tipo === "nombre") respuesta = await servicioUsuario.BuscarUsuariosAdmin(c.texto.toUpperCase());
    else respuesta = await servicioUsuario.VerListar();
    return listaRespuesta(respuesta, "usuarios").filter((u) => u?.id != null)
      .map((u) => usuarioVisible(u, c.tipo === "agencia" ? c.agencia : ""));
  }, [servicioUsuario]);
  const cargar = useCallback(async (c) => {
    if (!c) return false;
    const seq = ++version.current.valor;
    criterio.current = c;
    setConsultaRealizada(true); setCargando(true); setError(""); setLista([]); setPagina(1);
    try {
      const datos = await consultar(c);
      if (montado.current && seq === version.current.valor) setLista(c.tipo === "agencia" && c.texto ? datos.filter((u) => coincideUsuario(u, c.texto)) : datos);
      return true;
    } catch {
      if (montado.current && seq === version.current.valor) setError("No se pudo consultar los usuarios. Reintenta la búsqueda.");
      return false;
    } finally { if (montado.current && seq === version.current.valor) setCargando(false); }
  }, [consultar]);
  useEffect(() => {
    // Objeto mutable estable: la limpieza invalida todas las consultas pendientes,
    // incluso si se iniciaron después de montar este efecto.
    const contador = version.current;
    montado.current = true;
    if (agenciaInicial) cargar({ tipo: "agencia", agencia: texto(agenciaInicial), texto: "" });
    return () => {
      montado.current = false;
      contador.valor++;
    };
  }, [agenciaInicial, cargar]);
  function buscar(e) {
    e?.preventDefault();
    const q = textoBuscar.trim();
    if (!agenciaFiltro && !q) {
      Swal.fire("Buscar usuarios", "Escribe un nombre o apellido, selecciona una agencia o usa Ver todos.", "info");
      return;
    }
    cargar(agenciaFiltro ? { tipo: "agencia", agencia: agenciaFiltro, texto: q } : { tipo: "nombre", texto: q });
  }
  function cambiarAgencia(v) {
    setAgenciaFiltro(v); setTextoBuscar(""); setEstadoFiltro("todos"); setPagina(1);
    if (v) cargar({ tipo: "agencia", agencia: v, texto: "" });
    else { version.current.valor++; criterio.current = null; setConsultaRealizada(false); setCargando(false); setLista([]); setError(""); }
  }
  function verTodos() {
    setAgenciaFiltro(""); setTextoBuscar(""); setEstadoFiltro("todos");
    cargar({ tipo: "todos", texto: "" });
  }
  function nombreAgenciaUsuario(u) {
    return u.agenciaNombre || agencias.find((a) => texto(a.id) === texto(u.agenciaId))?.razonSocial || (u.agenciaId ? "Agencia " + u.agenciaId : "No informada");
  }
  const filtrados = useMemo(() => lista.filter((u) => estadoFiltro === "todos" || u.activo === (estadoFiltro === "activos")), [lista, estadoFiltro]);
  const paginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  const actual = Math.min(pagina, paginas);
  const visibles = filtrados.slice((actual - 1) * porPagina, actual * porPagina);
  const activos = lista.filter((u) => u.activo === true).length;
  const inactivos = lista.filter((u) => u.activo === false).length;
  const sinDatos = cargando || !!error || !consultaRealizada;
  function nuevo() { setEditor({ base: null, agencia: agenciaFiltro }); }
  function editar(u) { setEditor({ base: u, agencia: "" }); }

  async function guardar(f, base) {
    if (!empezar("usuario")) return;
    let enviado = false;
    try {
      let payload;
      if (base) {
        const frescos = await consultar(criterio.current);
        const fresco = frescos.find((u) => texto(u.id) === texto(base.id));
        if (!fresco) throw new Error("CONFLICTO");
        payload = combinarUsuario(fresco, base, f, agencias);
        enviado = true;
        await servicioUsuario.actualizaruseradmin(payload, base.id);
      } else {
        payload = datosUsuario(f, agencias, true);
        enviado = true;
        await servicioUsuario.register(payload);
      }
      if (montado.current) setEditor(null);
      // Al crear o reasignar, mostrar el comercio de destino para ver el registro.
      let siguiente = criterio.current;
      if (!base || texto(payload.agencia) !== texto(base.agenciaId)) {
        const destino = texto(payload.agencia);
        setAgenciaFiltro(destino); setTextoBuscar(""); setEstadoFiltro("todos");
        siguiente = { tipo: "agencia", agencia: destino, texto: "" };
      }
      const ok = await cargar(siguiente);
      await Swal.fire("Operación realizada", ok ? "Se actualizó la consulta de usuarios." : "Recarga el listado para comprobar el resultado.", ok ? "success" : "warning");
    } catch (e) {
      if (enviado) {
        if (montado.current) setEditor(null);
        await cargar(criterio.current);
        await Swal.fire("No se pudo confirmar el guardado", "Comprueba el listado o la agencia de destino antes de reintentar.", "warning");
      } else if (e.message === "CONFLICTO") {
        if (montado.current) setEditor(null);
        await cargar(criterio.current);
        await Swal.fire("El registro cambió", "Recarga la información y vuelve a editar.", "warning");
      } else await Swal.fire("No se guardaron cambios", "Revisa la agencia y vuelve a intentarlo.", "warning");
    } finally { terminar(); }
  }
  async function cambiarEstado(u) {
    if (busy || cargando || u.activo == null) return;
    const r = await Swal.fire({ title: u.activo ? "¿Desactivar usuario?" : "¿Activar usuario?", text: u.activo && texto(u.id) === texto(sesion.id) ? "Estás desactivando tu propia cuenta. Podrías perder el acceso al sistema." : u.nombre + " " + u.apellido, icon: "question", showCancelButton: true, confirmButtonText: u.activo ? "Desactivar" : "Activar", cancelButtonText: "Cancelar" });
    if (!r.isConfirmed || !empezar("usuario")) return;
    try {
      const frescos = await consultar(criterio.current);
      const fresco = frescos.find((x) => texto(x.id) === texto(u.id));
      if (!fresco || fresco.activo !== u.activo) {
        await cargar(criterio.current);
        await Swal.fire("Estado actualizado", "El usuario cambió en otra sesión. Revisa el listado.", "info");
        return;
      }
      const datos = { id: u.id, activo: !u.activo };
      if (typeof activarOInactivarUsuario === "function") await activarOInactivarUsuario(datos, u.id);
      else await servicioUsuario.activarOInactivarUsuario(datos, u.id);
      const ok = await cargar(criterio.current);
      await Swal.fire("Solicitud procesada", ok ? "Comprueba el nuevo estado en el listado." : "Recarga el listado para comprobarlo.", ok ? "success" : "warning");
    } catch {
      await cargar(criterio.current);
      await Swal.fire("No se pudo confirmar el cambio", "Verifica el estado antes de repetir la operación.", "warning");
    } finally { terminar(); }
  }
  async function resetPassword(u) {
    if (busy || cargando) return;
    const r = await Swal.fire({ title: "Restablecer contraseña", text: u.nombre + " " + u.apellido,
      input: "password", inputLabel: "Nueva contraseña", inputAttributes: { autocomplete: "new-password", autocapitalize: "off", spellcheck: "false" },
      inputValidator: (v) => !v?.trim() || v.length < 8 ? "Usa al menos 8 caracteres." : undefined,
      showCancelButton: true, confirmButtonText: "Cambiar contraseña", cancelButtonText: "Cancelar" });
    if (!r.isConfirmed || !empezar("usuario")) return;
    try {
      // Enviar la contraseña NUEVA y el ID, nunca la contraseña/hash anterior.
      await servicioUsuario.restablecercontrasena({ id: u.id, password: r.value }, u.id);
      await Swal.fire("Contraseña actualizada", "La solicitud fue aceptada por el servidor.", "success");
    } catch {
      await Swal.fire("No se pudo confirmar el cambio", "Revisa la respuesta del servidor antes de repetir el restablecimiento.", "warning");
    } finally { r.value = undefined; terminar(); }
  }

  const acciones = { sesion, busy: busy || cargando, editar: (u) => {
    if (cargandoAgencias || errorAgencias || !agencias.length) { Swal.fire("Agencias no disponibles", "Recarga la lista de agencias antes de editar usuarios.", "warning"); return; }
    editar(u);
  }, cambiarEstado, reset: resetPassword };
  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-2xl font-bold tracking-tight text-slate-900">Usuarios del sistema</h2><p className="mt-1 text-sm text-slate-500">Accesos y usuarios por agencia</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => cargar(criterio.current)} disabled={busy || cargando || !consultaRealizada}><FaSyncAlt /> Recargar</button>
        <button type="button" className={primary} onClick={nuevo} disabled={busy || cargandoAgencias || !!errorAgencias || !agencias.length}><FaPlus /> Añadir usuario</button>
      </div>
    </header>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Resumen Icon={FaUsers} label="Usuarios consultados" value={sinDatos ? "—" : lista.length} tone="blue" />
      <Resumen Icon={FaCheck} label="Activos" value={sinDatos ? "—" : activos} tone="green" />
      <Resumen Icon={FaTimes} label="Inactivos" value={sinDatos ? "—" : inactivos} tone="red" />
    </div>
    {errorAgencias && <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">No se cargó la lista de agencias. Regresa a Agencias para recargarla antes de crear o reasignar usuarios.</div>}
    <section className={card + " overflow-hidden"} aria-label="Listado de usuarios">
      <form onSubmit={buscar} className="grid grid-cols-1 gap-3 border-b border-slate-200 p-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)_150px_auto_auto] xl:items-end sm:p-4">
        <label className="min-w-0"><span className="mb-1 block text-xs font-semibold text-slate-600">Buscar usuario</span><span className="relative block"><FaSearch className="absolute left-3 top-3.5 text-slate-400" /><input className={input + " pl-9"} value={textoBuscar} onChange={(e) => setTextoBuscar(e.target.value)} placeholder="Nombre o apellido" disabled={busy} /></span></label>
        <label className="min-w-0"><span className="mb-1 block text-xs font-semibold text-slate-600">Agencia</span><select className={input} value={agenciaFiltro} disabled={busy || cargando} onChange={(e) => cambiarAgencia(e.target.value)}><option value="">Todas las agencias</option>{agencias.map((a) => <option key={a.id} value={texto(a.id)}>{a.razonSocial || nombreAgencia(a)}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-semibold text-slate-600">Estado</span><select className={input} value={estadoFiltro} onChange={(e) => { setEstadoFiltro(e.target.value); setPagina(1); }} disabled={busy}><option value="todos">Todos</option><option value="activos">Activos</option><option value="inactivos">Inactivos</option></select></label>
        <button type="submit" className={primary} disabled={busy || cargando}><FaSearch /> Buscar</button>
        <button type="button" className={button} onClick={verTodos} disabled={busy || cargando}><FaUsers /> Ver todos</button>
      </form>
      {cargando ? <Carga textoCarga="Cargando usuarios..." /> : error ? <div className="p-5"><p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p><button type="button" className={button} onClick={() => cargar(criterio.current)}><FaSyncAlt /> Reintentar</button></div> : !consultaRealizada ? <Vacio titulo="Consulta los usuarios" detalle="Busca por nombre o apellido, selecciona una agencia o pulsa Ver todos." /> : !filtrados.length ? <Vacio titulo="Sin usuarios" detalle="No se encontraron usuarios con estos criterios." /> : <>
        <div className="hidden overflow-x-auto lg:block"><table className="w-full min-w-[1120px] text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-slate-600"><tr>{["ID", "Nombre y apellido", "Cédula", "Teléfono", "Dirección", "Correo", "Agencia", "Estado", "Acciones"].map((h) => <th scope="col" key={h} className="px-3 py-3 font-bold">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{visibles.map((u) => <tr key={u.id} className="hover:bg-slate-50">
            <td className="px-3 py-3 text-slate-500">{u.id}</td>
            <td className="px-3 py-3 font-bold text-slate-800">{u.nombre} {u.apellido}</td>
            <td className="px-3 py-3">{u.cedula || "—"}</td>
            <td className="px-3 py-3">{u.telefono || "—"}</td>
            <td className="max-w-[180px] break-words px-3 py-3 text-slate-600">{u.direccion || "—"}</td>
            <td className="max-w-[200px] break-all px-3 py-3">{u.email || "—"}</td>
            <td className="max-w-[180px] break-words px-3 py-3">{nombreAgenciaUsuario(u)}</td>
            <td className="px-3 py-3"><EstadoBool value={u.activo} si="Activo" no="Inactivo" /></td>
            <td className="px-3 py-3"><AccionesUsuario u={u} {...acciones} /></td>
          </tr>)}</tbody>
        </table></div>
        <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:hidden">
          {visibles.map((u) => <article key={u.id} className={card + " space-y-3 p-4"}>
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-bold">{u.nombre} {u.apellido}</h3><p className="mt-1 break-words text-xs text-slate-500">{nombreAgenciaUsuario(u)}</p></div><EstadoBool value={u.activo} si="Activo" no="Inactivo" /></div>
            <dl className="grid grid-cols-2 gap-2 text-xs">{[["ID", u.id], ["Cédula", u.cedula], ["Teléfono", u.telefono], ["Correo", u.email], ["Dirección", u.direccion]].map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-slate-500">{k}</dt><dd className="mt-1 break-words font-medium">{v || "—"}</dd></div>)}</dl>
            <div className="border-t border-slate-200 pt-3"><AccionesUsuario u={u} {...acciones} /></div>
          </article>)}
        </div>
      </>}
      {!sinDatos && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-3 sm:p-4">
        <p className="text-xs text-slate-500">Mostrando {filtrados.length ? (actual - 1) * porPagina + 1 : 0}–{Math.min(actual * porPagina, filtrados.length)} de {filtrados.length} usuarios</p>
        <div className="flex items-center gap-2"><select className="rounded-lg border border-slate-300 bg-white p-2 text-xs" aria-label="Usuarios por página" value={porPagina} onChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(1); }}>{[10, 20, 50].map((n) => <option key={n} value={n}>{n} / página</option>)}</select><IconButton Icon={FaChevronLeft} title="Página anterior" clase="text-slate-600" disabled={actual <= 1} onClick={() => setPagina(actual - 1)} /><span className="text-sm font-semibold">{actual} / {paginas}</span><IconButton Icon={FaChevronRight} title="Página siguiente" clase="text-slate-600" disabled={actual >= paginas} onClick={() => setPagina(actual + 1)} /></div>
      </footer>}
    </section>
    {editor && <FormularioUsuario key={editor.base?.id ?? "nuevo"} editor={editor} agencias={agencias} sesion={sesion} busy={busy} onClose={() => setEditor(null)} onSave={guardar} />}
  </div>;
}

// Consulta del certificado electrónico.
function ModalFirma({ estado, onClose }) {
  const [label, color] = estadoCertificado(estado.info);
  return <Modal titulo="Información de firma electrónica" subtitulo={nombreAgencia(estado.agencia)} onClose={onClose} ancho="max-w-2xl">
    <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
      {estado.cargando ? <Carga textoCarga="Consultando certificado..." /> : estado.error ? <Vacio titulo="No se pudo consultar la firma" detalle={estado.error} /> : <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4"><FaShieldAlt className="text-3xl text-teal-700" /><div><p className="mb-1 text-xs text-slate-500">Estado por fechas</p><Badge color={color}>{label}</Badge></div></div>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[["Titular", estado.info?.name], ["Entidad emisora", estado.info?.entidad], ["Emitido", fecha(estado.info?.emitido)], ["Válido hasta", fecha(estado.info?.valido)]].map(([k, v]) => <div key={k} className="min-w-0 rounded-lg border border-slate-200 p-3"><dt className="text-xs text-slate-500">{k}</dt><dd className="mt-1 break-words text-sm font-semibold">{v || "No informado"}</dd></div>)}
        </dl>
        <p className="text-xs text-slate-500">La vigencia por fechas no garantiza la autorización de comprobantes por el SRI.</p>
      </div>}
    </div>
    <footer className="flex shrink-0 justify-end border-t border-slate-200 p-3"><button type="button" className={button} onClick={onClose}>Cerrar</button></footer>
  </Modal>;
}

// 6. Controlador. Las solicitudes de escritura se bloquean para evitar
// dobles envíos; todo cambio se vuelve a consultar en el backend.
function PanelAgencias({ sesion, servicioUsuario, activarOInactivarUsuario, permitirDescargaFirma }) {
  const navigate = useNavigate();
  const [agencias, setAgencias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [ocupacion, setOcupacion] = useState("");
  const [buscar, setBuscar] = useState("");
  const [ambiente, setAmbiente] = useState("todos");
  const [firmaFiltro, setFirmaFiltro] = useState("todos");
  const [page, setPage] = useState(1);
  const [porPagina, setPorPagina] = useState(10);
  const [editor, setEditor] = useState(null);
  const [vista, setVista] = useState("agencias");
  const [agenciaInicial, setAgenciaInicial] = useState("");
  const [firma, setFirma] = useState(null);
  const montado = useRef(false);
  const versionAgencias = useRef({ valor: 0 });
  const versionFirma = useRef({ valor: 0 });
  const lock = useRef(false);
  const busy = !!ocupacion;
  const cargar = useCallback(async () => {
    const seq = ++versionAgencias.current.valor;
    setCargando(true); setError("");
    try {
      const lista = listaRespuesta(await serviceAgencia.get_negocios(), "agencias");
      if (montado.current && seq === versionAgencias.current.valor) setAgencias(lista.filter((a) => a?.id != null).map(agenciaVisible));
      return true;
    } catch {
      if (montado.current && seq === versionAgencias.current.valor) setError("No se pudo cargar el listado. Vuelve a intentarlo.");
      return false;
    } finally { if (montado.current && seq === versionAgencias.current.valor) setCargando(false); }
  }, []);
  useEffect(() => {
    const contadorAgencias = versionAgencias.current;
    const contadorFirma = versionFirma.current;
    montado.current = true; cargar();
    return () => {
      montado.current = false;
      contadorAgencias.valor++;
      contadorFirma.valor++;
    };
  }, [cargar]);
  function empezar(tipo) { if (lock.current) return false; lock.current = true; setOcupacion(tipo); return true; }
  function terminar() { lock.current = false; if (montado.current) setOcupacion(""); }
  const stats = useMemo(() => ({
    total: agencias.length,
    produccion: agencias.filter((a) => a.ambiente === "PRODUCCION").length,
    pruebas: agencias.filter((a) => a.ambiente === "PRUEBAS").length,
    firma: agencias.filter((a) => a.firmaRegistrada).length,
  }), [agencias]);
  const filtradas = useMemo(() => agencias.filter((a) =>
    coincideAgencia(a, buscar) &&
    (ambiente === "todos" || a.ambiente === ambiente) &&
    (firmaFiltro === "todos" || a.firmaRegistrada === (firmaFiltro === "si"))
  ), [agencias, buscar, ambiente, firmaFiltro]);
  const paginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const paginaActual = Math.min(page, paginas);
  const visibles = filtradas.slice((paginaActual - 1) * porPagina, paginaActual * porPagina);
  function filtro(set, v) { set(v); setPage(1); }
  async function guardar(form, base) {
    if (!empezar("guardar")) return;
    let enviado = false;
    try {
      if (base) {
        const lista = listaRespuesta(await serviceAgencia.get_negocios(), "agencias");
        const fresco = lista.find((a) => texto(a.id) === texto(base.id));
        if (!fresco) throw new Error("NO_ENCONTRADA");
        const p = payloadEditar(fresco, base, form);
        enviado = true;
        await serviceAgencia.editarNegocio(p, base.id);
      } else {
        enviado = true;
        await serviceAgencia.crearNegocio(payloadNuevo(form));
      }
      if (montado.current) setEditor(null);
      const ok = await cargar();
      await Swal.fire(ok ? "Registro guardado" : "Operación enviada", ok ? "El listado se actualizó." : "Recarga el listado para confirmar el resultado.", ok ? "success" : "warning");
    } catch (e) {
      if (enviado) {
        if (montado.current) setEditor(null);
        await cargar();
        await Swal.fire("No se pudo confirmar el guardado", "Revisa el listado antes de volver a crear o modificar la agencia.", "warning");
      } else await Swal.fire("No se guardaron cambios", e.message === "CONFLICTO" ? "Otro terminal modificó los mismos datos. Cierra el formulario, recarga y vuelve a editar." : "No se pudo verificar la agencia. Recarga los datos.", "warning");
    } finally { terminar(); }
  }
  function verUsuarios(a) {
    setAgenciaInicial(texto(a.id));
    setVista("usuarios");
  }
  function cambiarVista(v) {
    if (busy || v === vista) return;
    setAgenciaInicial("");
    setVista(v);
  }
  async function verFirma(a) {
    const seq = ++versionFirma.current.valor;
    setFirma({ agencia: a, cargando: true, info: null, error: "" });
    try {
      const res = await serviceAgencia.validadFirmaElectronica(a.id);
      const f = res?.data ?? res;
      if (!f || typeof f !== "object" || Array.isArray(f) || (!f.name && !f.valido)) throw new Error("Respuesta inválida");
      if (montado.current && seq === versionFirma.current.valor) setFirma({ agencia: a, cargando: false, error: "", info: { name: texto(f.name), entidad: texto(f.entidad), emitido: f.emitido, valido: f.valido } });
    } catch {
      if (montado.current && seq === versionFirma.current.valor) setFirma({ agencia: a, cargando: false, info: null, error: "Comprueba el estado del certificado o vuelve a intentarlo." });
    }
  }
  async function descargarFirma(a) {
    if (!permitirDescargaFirma || !a.firmaRegistrada || lock.current) return;
    const r = await Swal.fire({ title: "¿Descargar firma electrónica?", text: "El archivo .p12 de " + nombreAgencia(a) + " contiene material criptográfico privado. Guárdalo en un lugar seguro y no lo compartas.", icon: "warning", showCancelButton: true, confirmButtonText: "Descargar", cancelButtonText: "Cancelar" });
    if (!r.isConfirmed || !empezar("firma")) return;
    let url;
    try {
      const res = await serviceAgencia.DescragarFirma(a.id);
      const b64 = texto((res?.data ?? res)?.firmab64).replace(/\s/g, "");
      if (!b64) throw new Error("Archivo no informado");
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      url = URL.createObjectURL(new Blob([bytes], { type: "application/x-pkcs12" }));
      const link = document.createElement("a");
      link.href = url; link.download = (a.razonSocial || "agencia").replace(/[^\p{L}\p{N} _-]/gu, "_").slice(0, 120) + ".p12";
      document.body.appendChild(link); link.click(); link.remove();
    } catch { await Swal.fire("No se pudo descargar", "Revisa el certificado y los permisos de administración.", "error"); }
    finally { if (url) window.setTimeout(() => URL.revokeObjectURL(url), 1000); terminar(); }
  }
  const acciones = { busy: busy || cargando, editar: (a) => setEditor({ base: formaAgencia(a) }), usuarios: verUsuarios, firma: verFirma, descargar: descargarFirma, permitirDescargaFirma };
  return <div className="min-h-screen min-w-0 bg-slate-100 text-slate-800">
    <nav className="flex flex-wrap items-center justify-between gap-3 bg-[#142234] px-4 py-4 text-slate-100 sm:px-6">
      <h1 className="flex items-center gap-2 text-sm font-bold uppercase"><FaBuilding /> Administración de agencias y usuarios</h1>
      <button type="button" disabled={busy} onClick={() => navigate("/dashboard")} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20 disabled:opacity-50"><FaArrowLeft /> Menú principal</button>
    </nav>
    <main className="mx-auto max-w-[1700px] space-y-4 p-3 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2" aria-label="Secciones de administración">
        {[["agencias", "Agencias", FaBuilding], ["usuarios", "Usuarios del sistema", FaUsers]].map(([id, label, Icon]) => (
          <button key={id} type="button" aria-pressed={vista === id} disabled={busy} onClick={() => cambiarVista(id)}
            className={"inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition sm:flex-none " + (vista === id ? "bg-[#142234] text-white" : "text-slate-600 hover:bg-slate-100")}><Icon /> {label}</button>
        ))}
      </div>
      {vista === "usuarios" ? <PanelUsuarios sesion={sesion} agencias={agencias} agenciaInicial={agenciaInicial} cargandoAgencias={cargando} errorAgencias={error} servicioUsuario={servicioUsuario} busy={busy} empezar={empezar} terminar={terminar} activarOInactivarUsuario={activarOInactivarUsuario} /> : <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-2xl font-bold tracking-tight text-slate-900">Locales comerciales</h2><p className="mt-1 text-sm text-slate-500">Administración de empresas registradas en QSoft</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={busy || cargando} onClick={cargar}><FaSyncAlt /> Recargar</button><button type="button" className={primary} disabled={busy || cargando || !!error} onClick={() => setEditor({ base: null })}><FaPlus /> Nuevo comercio</button></div>
      </header>
      <section aria-label="Resumen de agencias" className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <Resumen Icon={FaBuilding} label="Total de agencias" value={cargando || error ? "—" : stats.total} tone="blue" />
        <Resumen Icon={FaFileInvoice} label="Producción" value={cargando || error ? "—" : stats.produccion} tone="green" />
        <Resumen Icon={FaFlask} label="Pruebas" value={cargando || error ? "—" : stats.pruebas} tone="amber" />
        <Resumen Icon={FaShieldAlt} label="Firma registrada" value={cargando || error ? "—" : stats.firma} tone="neutral" />
      </section>
      <section className={card + " overflow-hidden"} aria-label="Listado de agencias">
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 p-3 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_220px_220px_auto] xl:items-end sm:p-4">
          <label className="min-w-0"><span className="mb-1 block text-xs font-semibold text-slate-600">Buscar agencia</span><span className="relative block"><FaSearch className="absolute left-3 top-3.5 text-slate-400" /><input className={input + " pl-9"} value={buscar} onChange={(e) => filtro(setBuscar, e.target.value)} placeholder="RUC, nombre comercial o razón social" /></span></label>
          <label><span className="mb-1 block text-xs font-semibold text-slate-600">Ambiente</span><select className={input} value={ambiente} onChange={(e) => filtro(setAmbiente, e.target.value)}><option value="todos">Todos</option><option value="PRODUCCION">Producción</option><option value="PRUEBAS">Pruebas</option></select></label>
          <label><span className="mb-1 block text-xs font-semibold text-slate-600">Firma electrónica</span><select className={input} value={firmaFiltro} onChange={(e) => filtro(setFirmaFiltro, e.target.value)}><option value="todos">Todas</option><option value="si">Con firma registrada</option><option value="no">Sin firma registrada</option></select></label>
          <button type="button" className={button} onClick={() => { setBuscar(""); setAmbiente("todos"); setFirmaFiltro("todos"); setPage(1); }}><FaTimes /> Limpiar filtros</button>
        </div>
        {cargando ? <Carga /> : error ? <div className="p-5"><p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p><button type="button" className={button} onClick={cargar}><FaSyncAlt /> Reintentar</button></div> : !filtradas.length ? <Vacio titulo="Sin registros" detalle="No se encontraron agencias con los filtros seleccionados." /> : <TablaAgencias agencias={visibles} acciones={acciones} />}
        {!cargando && !error && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-3 text-sm sm:p-4">
          <p className="text-xs text-slate-500">Mostrando {filtradas.length ? (paginaActual - 1) * porPagina + 1 : 0}–{Math.min(paginaActual * porPagina, filtradas.length)} de {filtradas.length} agencias</p>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Registros por página" className="rounded-lg border border-slate-300 bg-white p-2 text-xs" value={porPagina} onChange={(e) => filtro(setPorPagina, Number(e.target.value))}>{[10, 20, 50].map((n) => <option key={n} value={n}>{n} / página</option>)}</select>
            <IconButton Icon={FaChevronLeft} title="Página anterior" clase="text-slate-600" disabled={paginaActual <= 1} onClick={() => setPage(paginaActual - 1)} />
            <span className="font-semibold tabular-nums">{paginaActual} / {paginas}</span>
            <IconButton Icon={FaChevronRight} title="Página siguiente" clase="text-slate-600" disabled={paginaActual >= paginas} onClick={() => setPage(paginaActual + 1)} />
          </div>
        </footer>}
      </section>
      {busy && ocupacion === "firma" && <div role="status" className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-600"><FaDownload className="mr-2 inline" /> Descargando certificado...</div>}
      </>}
    </main>
    {editor && <FormularioAgencia editor={editor} key={editor.base?.id ?? "new"} busy={busy} onSave={guardar} onClose={() => setEditor(null)} />}
    {firma && <ModalFirma estado={firma} onClose={() => { versionFirma.current.valor++; setFirma(null); }} />}
  </div>;
}

// 7. Acceso exclusivamente al rol ADMIN indicado por el proyecto.
// Si ADMIN también es un rol de comercio, el backend debe diferenciarlo.
export default function Agencias({ rolesPermitidos = ["ADMIN"], servicioUsuario = serviceUsuarioApi, activarOInactivarUsuario, permitirDescargaFirma = true } = {}) {
  const navigate = useNavigate();
  const sesion = sesionAdmin(rolesPermitidos);
  if (!sesion) return <div className="flex min-h-[70vh] items-center justify-center bg-slate-100 p-4"><div className={card + " max-w-md space-y-4 p-6 text-center"}><FaExclamationTriangle className="mx-auto text-3xl text-amber-500" /><h1 className="text-lg font-bold">Acceso restringido</h1><p className="text-sm text-slate-600">Solo un administrador autorizado puede gestionar todas las agencias.</p><button type="button" className={button} onClick={() => navigate("/dashboard")}><FaArrowLeft /> Menú principal</button></div></div>;
  return <PanelAgencias key={sesion.id} sesion={sesion} servicioUsuario={servicioUsuario} activarOInactivarUsuario={activarOInactivarUsuario} permitirDescargaFirma={permitirDescargaFirma} />;
}
