// Utilidades y controles compartidos por los cuatro componentes de inventario.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaBoxes, FaSearch, FaTimes, FaChevronLeft, FaChevronRight, FaCheck, FaSyncAlt } from "react-icons/fa";
import Swal from "sweetalert2";
import Spinner from "../../componets/Spinner.js";

export const card = "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm";
export const input = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100";
export const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
export const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
export const texto = v => v == null ? "" : String(v);
export const normalizar = v => texto(v).trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
export const medidaId = a => a?.medida && typeof a.medida === "object" ? a.medida.id : a?.medida ?? a?.medidaId;
export function medidaNombre(a, medidas = []) {
  const v = a?.medida;
  if (v && typeof v === "object" && v.nombre) return texto(v.nombre);
  const id = medidaId(a);
  return texto(medidas.find(m => texto(m.id) === texto(id))?.nombre) || (id != null && id !== "" ? texto(id) : "—");
}
export const numero = v => v == null || texto(v).trim() === "" || !Number.isFinite(Number(v)) ? null : Number(v);
const formato = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 8 });
export const cantidadVista = v => numero(v) == null ? "—" : formato.format(numero(v));
export function listaRespuesta(res, claves = []) {
  const data = res?.data ?? res;
  if (Array.isArray(data)) return data;
  for (const k of claves) if (Array.isArray(data?.[k])) return data[k];
  if (Array.isArray(data?.rows)) return data.rows;
  throw new Error("La respuesta del servicio no contiene una lista");
}
export function articuloValido(a) { return a && a.id != null && texto(a.id) !== ""; }
export const listaArticulos = res => listaRespuesta(res, ["articulos", "Articulos"]).filter(articuloValido);
export const listaMedidas = res => listaRespuesta(res, ["medidas"]).filter(m => m && m.id != null);
export const mensajeError = (error, fallback) => {
  // Evita mostrar mensajes internos del servidor o datos sensibles.
  if (error?.response?.status === 403) return "No tienes permiso para realizar esta operación.";
  return fallback;
};

// La edición utiliza exclusivamente los campos de Angular editables.
// El stock solo se envía al crear; las modificaciones pertenecen a ajustes.
export function formaArticulo(a) {
  return { id: a?.id ?? 0, codigo: texto(a?.codigo), nombre: texto(a?.nombre),
    descripcion: texto(a?.descripcion), medida: texto(medidaId(a)), stock: texto(a?.stock ?? 0) };
}
export function validarArticulo(f, medidas, nuevo) {
  if (!f.nombre.trim()) return "Ingresa el nombre del artículo.";
  if (!f.descripcion.trim()) return "Ingresa la descripción.";
  if (!medidas.some(m => texto(m.id) === f.medida)) return "Selecciona una unidad de medida válida.";
  if (nuevo && (numero(f.stock) == null || numero(f.stock) < 0)) return "El stock inicial debe ser un número mayor o igual a cero.";
  return "";
}
export function payloadArticulo(f, medidas, nuevo) {
  const m = medidas.find(x => texto(x.id) === f.medida);
  if (!m) throw new Error("Medida no encontrada");
  const p = { id: f.id, codigo: f.codigo.trim().toUpperCase(), nombre: f.nombre.trim().toUpperCase(),
    descripcion: f.descripcion.trim().toUpperCase(), medida: m.id };
  if (nuevo) p.stock = numero(f.stock);
  return p;
}
export function validarAjuste(tipo, cantidad) {
  if (!["1", "2"].includes(tipo)) return "Selecciona ingreso o egreso.";
  // No se redondea la cantidad enviada al backend.
  if (!/^\d+(?:\.\d+)?$/.test(texto(cantidad).trim()) || numero(cantidad) == null || numero(cantidad) <= 0)
    return "Ingresa una cantidad válida mayor a cero.";
  return "";
}
export function stockEstimado(stock, tipo, cantidad) {
  const s = numero(stock), c = numero(cantidad);
  return s == null || validarAjuste(tipo, cantidad) || c == null ? null : s + (tipo === "1" ? c : -c);
}

// Consultas con protección frente a respuestas viejas, desmontaje y StrictMode.
// El cleanup opera sobre un objeto capturado, no sobre ref.current.
export function useConsulta() {
  const control = useRef({ activo: false, version: 0 });
  const [estado, setEstado] = useState({ lista: [], cargando: false, error: "" });
  useEffect(() => {
    const c = control.current;
    c.activo = true;
    return () => { c.activo = false; c.version++; };
  }, []);
  const ejecutar = useCallback(async (fn, error = "No se pudo consultar la información.") => {
    const c = control.current;
    const v = ++c.version;
    setEstado({ lista: [], cargando: true, error: "" });
    try {
      const lista = await fn();
      if (!c.activo || v !== c.version) return null;
      setEstado({ lista, cargando: false, error: "" }); return lista;
    } catch (e) {
      if (c.activo && v === c.version) setEstado({ lista: [], cargando: false, error: mensajeError(e, error) });
      return null;
    }
  }, []);
  const limpiar = useCallback(() => {
    control.current.version++;
    setEstado({ lista: [], cargando: false, error: "" });
  }, []);
  return { ...estado, ejecutar, limpiar };
}

export function Carga({ textoCarga = "Cargando información..." }) {
  return <div className="flex min-h-[150px] items-center justify-center p-5" role="status"><Spinner size="lg" text={textoCarga} /></div>;
}
export function Vacio({ titulo = "Sin registros", detalle }) {
  return <div className="flex min-h-[150px] flex-col items-center justify-center gap-2 p-6 text-center"><FaBoxes className="text-3xl text-slate-300" /><h3 className="font-bold text-slate-700">{titulo}</h3>{detalle && <p className="text-sm text-slate-500">{detalle}</p>}</div>;
}
export function ErrorConsulta({ error, reintentar }) {
  return <div className="space-y-3 p-4"><p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>{reintentar && <button type="button" onClick={reintentar} className={button}><FaSyncAlt /> Reintentar</button>}</div>;
}
export function Indicador({ Icon, label, value, tone = "teal" }) {
  const estilos = { teal: "bg-teal-50 text-teal-700", blue: "bg-blue-50 text-blue-700", amber: "bg-amber-50 text-amber-700", slate: "bg-slate-100 text-slate-700" };
  return <div className={card + " flex min-h-[90px] items-center gap-3 p-4"}><span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-lg " + estilos[tone]}><Icon /></span><div className="min-w-0"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 break-words text-2xl font-bold tabular-nums text-slate-900">{value}</p></div></div>;
}
export function Stock({ value, unidad }) {
  const n = numero(value);
  return <span className={"inline-flex flex-wrap items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold " + (n == null ? "bg-slate-100 text-slate-600" : n <= 0 ? "bg-amber-50 text-amber-800" : "bg-teal-50 text-teal-800")}>{cantidadVista(value)} {unidad && unidad !== "—" ? unidad : ""}</span>;
}
export function IconButton({ Icon, title, clase = "text-slate-700", disabled, onClick }) {
  return <button type="button" title={title} aria-label={title} disabled={disabled} onClick={onClick} className={"inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-slate-100 text-base hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:opacity-40 " + clase}><Icon aria-hidden="true" /></button>;
}
export function Campo({ label, children, ...props }) {
  return <label className="block min-w-0 space-y-1"><span className="text-xs font-semibold text-slate-600">{label}{props.required && <span className="ml-1 text-red-500">*</span>}</span>{children || <input className={input} {...props} />}</label>;
}
export function Paginador({ total, pagina, porPagina, onPage, onSize }) {
  const paginas = Math.max(1, Math.ceil(total / porPagina)), act = Math.min(pagina, paginas);
  return <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-3 text-xs text-slate-600 sm:p-4"><span>Mostrando {total ? (act-1)*porPagina+1 : 0}–{Math.min(act*porPagina,total)} de {total}</span><div className="flex items-center gap-2"><select aria-label="Registros por página" className="rounded-lg border border-slate-300 bg-white p-2" value={porPagina} onChange={e => onSize(Number(e.target.value))}>{[10,20,50].map(n => <option key={n} value={n}>{n} / página</option>)}</select><IconButton Icon={FaChevronLeft} title="Página anterior" disabled={act <= 1} onClick={() => onPage(act - 1)} /><span className="font-semibold tabular-nums">{act} / {paginas}</span><IconButton Icon={FaChevronRight} title="Página siguiente" disabled={act >= paginas} onClick={() => onPage(act+1)} /></div></footer>;
}

export function Modal({ titulo, subtitulo, busy, onClose, children, ancho = "max-w-3xl" }) {
  const panel = useRef(null);
  const cerrar = useRef(onClose); cerrar.current = onClose;
  const ocupado = useRef(busy); ocupado.current = busy;
  useEffect(() => {
    const nodo = panel.current;
    const anterior = document.activeElement, scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden"; nodo?.focus();
    const key = e => {
      if (Swal.isVisible()) return;
      if (e.key === "Escape" && !ocupado.current) { e.preventDefault(); cerrar.current(); }
      if (e.key !== "Tab") return;
      const items = [...(nodo?.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]') || [])].filter(x => x.getClientRects().length);
      if (!items.length) { e.preventDefault(); return; }
      if (e.shiftKey && (!items.includes(document.activeElement) || document.activeElement === items[0])) { e.preventDefault(); items[items.length-1].focus(); }
      else if (!e.shiftKey && (!items.includes(document.activeElement) || document.activeElement === items[items.length-1])) { e.preventDefault(); items[0].focus(); }
    };
    document.addEventListener("keydown",key);
    return () => { document.body.style.overflow = scroll; document.removeEventListener("keydown",key); if(anterior?.isConnected) anterior.focus(); };
  },[]);
  return createPortal(<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-5"><section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titulo} className={"flex max-h-[94dvh] w-full min-w-0 flex-col overflow-hidden rounded-xl bg-white shadow-2xl outline-none " + ancho}><header className="flex shrink-0 items-start justify-between gap-3 bg-[#142234] px-4 py-4 text-white sm:px-5"><div className="min-w-0"><h2 className="break-words text-lg font-bold">{titulo}</h2>{subtitulo && <p className="mt-1 text-xs text-slate-300">{subtitulo}</p>}</div><button type="button" aria-label="Cerrar" disabled={busy} onClick={onClose} className="rounded-lg bg-white/10 p-3 hover:bg-white/20 disabled:opacity-50"><FaTimes /></button></header>{children}</section></div>,document.body);
}

// Selector reutilizado en Kardex y Ajustes. La consulta usa el endpoint
// real y se efectúa al pulsar Buscar o Enter.
export function SelectorArticulo({ sesion, servicio, seleccionado, onSelect, busy, medidas = [] }) {
  const [q,setQ]=useState("");
  const [consultado,setConsultado]=useState(false);
  const { lista,cargando,error,ejecutar,limpiar } = useConsulta();
  async function buscar(e) {
    e?.preventDefault();
    if (busy || cargando) return;
    if (q.trim().length < 2) { await Swal.fire("Buscar artículo","Escribe al menos dos caracteres.","info"); return; }
    setConsultado(true);
    await ejecutar(async()=>listaArticulos(await servicio.localizaArticulo(sesion.agenciaId,q.trim().toUpperCase())),"No se pudieron localizar los artículos.");
  }
  function seleccionar(a) { if (busy) return; onSelect(a); setQ(""); setConsultado(false); limpiar(); }
  return <section className={card + " overflow-hidden"}>
    <form className="flex flex-wrap gap-2 border-b border-slate-200 p-3 sm:p-4" onSubmit={buscar}>
      <label className="min-w-[180px] flex-1"><span className="mb-1 block text-xs font-semibold text-slate-600">Buscar artículo</span><input className={input} placeholder="Código o nombre" value={q} onChange={e=>setQ(e.target.value)} disabled={busy} /></label>
      <div className="flex items-end gap-2"><button className={primary} disabled={busy || cargando} type="submit"><FaSearch /> Buscar</button>{seleccionado && <button className={button} type="button" disabled={busy} onClick={()=>onSelect(null)}><FaTimes /> Quitar selección</button>}</div>
    </form>
    {cargando ? <Carga textoCarga="Buscando artículos..." /> : error ? <ErrorConsulta error={error} reintentar={()=>buscar()} /> : consultado && !lista.length ? <Vacio titulo="Sin resultados" /> : lista.length>0 && <div className="max-h-[340px] divide-y divide-slate-100 overflow-y-auto">{lista.map(a=><button type="button" key={a.id} disabled={busy} onClick={()=>seleccionar(a)} className="flex w-full items-center justify-between gap-3 p-3 text-left transition hover:bg-teal-50 disabled:opacity-50 sm:p-4"><div className="min-w-0"><p className="break-words text-sm font-bold">{a.nombre}</p><p className="mt-1 break-words text-xs text-slate-500">{a.codigo || "Sin código"} · {medidaNombre(a,medidas)}</p></div><Stock value={a.stock} /><FaCheck className="shrink-0 text-teal-700" /></button>)}</div>}
  </section>;
}
