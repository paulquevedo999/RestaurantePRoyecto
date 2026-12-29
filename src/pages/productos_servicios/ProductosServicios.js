// ============================================================================
// QSoft | PRODUCTOS Y SERVICIOS - React + JavaScript + Tailwind CSS
// Ruta sugerida: src/pages/productos_servicios/ProductosServicios.js
// Migración de productos.component.html y productos.component.ts de Angular.
// No requiere jQuery, Bootstrap, formularios de Angular ni dependencias nuevas.
// ============================================================================

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import Swal from "sweetalert2";
import Spinner from "../../componets/Spinner.js";
import { serviceProducto } from "../../services/ServiceProducto";
import { serviceCategoria } from "../../services/serviceCategoria";
import { serviceArticulos as articulosApi } from "../../services/ServiceArticulos";
import { serviceProductoArticulo as productoArticuloApi } from "../../services/ServiceProductoArticulo";
import { subirImagenesArchivos as archivosApi } from "../../services/SubirImagenesArchivos";
import {
  FaArrowLeft, FaSearch, FaPlus, FaPen, FaFolderOpen, FaExchangeAlt,
  FaBoxOpen, FaImage, FaTimes, FaSave, FaCopy, FaCheckCircle,
  FaTimesCircle, FaSyncAlt, FaChevronRight, FaLayerGroup, FaTrash,
} from "react-icons/fa";

// 1. PALETA Y ESTILOS REUTILIZABLES
const panel = "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm";
const input = "min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100 disabled:opacity-70";
const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45";
const head = "px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600";
const cell = "px-3 py-3 align-middle text-xs text-slate-700";
const moneda = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD", maximumFractionDigits: 4 });
const colorBase = "#4D7380";

function leerSesion() {
  try {
    const token = localStorage.getItem("token");
    const d = token ? jwtDecode(token) : null;
    if (!d || d.usuarioAgenciaid == null || d.usuarioId == null) return null;
    return {
      usuarioId: d.usuarioId,
      agenciaId: d.usuarioAgenciaid,
      empresa: d.usuarioNombreComercial || d.usuarioRazonSocial || "",
      // El JWT de QSoft usa exactamente UsuarioAgenciaopt2.
      imagenes: String(d.UsuarioAgenciaopt2 ?? "").toUpperCase() === "SI",
    };
  } catch {
    return null;
  }
}

const idTexto = (id) => id == null ? "" : String(id);
const texto = (v) => v == null ? "" : String(v);
const esVerdadero = (v) => v === true || v === 1 || ["true", "1", "si", "sí"].includes(String(v).toLowerCase());
const colorValido = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const colorSeguro = (v) => colorValido(v) ? v : colorBase;
const etiqueta = (v) => typeof v === "object" && v !== null ? texto(v.descripcion || v.nombre) || "—" : texto(v) || "—";
const idRelacion = (v) => v && typeof v === "object" ? v.id : v;

function leerLista(res, label) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.rows)) return res.rows;
  throw new Error("El servicio de " + label + " no devolvió una lista.");
}

function mensajeError(err) {
  const data = err?.response?.data;
  return typeof data?.error === "string" ? data.error :
    typeof data?.message === "string" ? data.message :
    typeof data?.msm === "string" ? data.msm :
    typeof data === "string" ? data : err?.message || "Ocurrió un error inesperado.";
}

const exito = (title) => Swal.fire({ icon: "success", title, timer: 1600, showConfirmButton: false });
const errorAlerta = (title, err) => Swal.fire({ icon: "error", title, text: mensajeError(err) });

function precioVisible(valor) {
  if (valor == null || texto(valor).trim() === "") return "—";
  const n = Number(valor);
  return Number.isFinite(n) ? moneda.format(n) : "—";
}

// 2. FORMULARIO: conserva los nombres exactos del modelo Angular y de la API.
function nuevoFormulario(categoriaId) {
  return {
    id: 0, codigoP: "", nombre: "", descripcion: "", precio: "0",
    inventario: false, activo: true, categoryId: categoriaId,
    tarifa: "", impuesto: "", color: colorBase,
  };
}

function formularioEditar(p, categoriaId) {
  return {
    id: p.id, codigoP: texto(p.codigoP), nombre: texto(p.nombre),
    descripcion: texto(p.descripcion), precio: texto(p.precio),
    inventario: esVerdadero(p.inventario), activo: esVerdadero(p.activo),
    categoryId: categoriaId, tarifa: idTexto(idRelacion(p.tarifa)),
    impuesto: idTexto(idRelacion(p.impuesto)), color: p.color ?? colorBase,
  };
}

function prepararProducto(form, impuestos, tarifas) {
  const codigo = texto(form.codigoP).trim();
  const nombre = texto(form.nombre).trim().toUpperCase();
  const descripcion = texto(form.descripcion).trim().toUpperCase();
  const precio = Number(form.precio);
  const impuesto = impuestos.find((i) => idTexto(i.id) === idTexto(form.impuesto));
  const tarifa = tarifas.find((t) => idTexto(t.id) === idTexto(form.tarifa));
  if (!codigo || !nombre || !descripcion) throw new Error("Completa el código, nombre y descripción.");
  if (descripcion.length > 77) throw new Error("La descripción admite hasta 77 caracteres, incluyendo espacios.");
  if (texto(form.precio).trim() === "" || !Number.isFinite(precio) || precio < 0) {
    throw new Error("Ingresa un precio numérico mayor o igual a cero.");
  }
  if (!impuesto || !tarifa) throw new Error("Selecciona un impuesto y una tarifa de IVA.");
  if (form.categoryId == null || idTexto(form.categoryId) === "") throw new Error("Selecciona una categoría.");
  return { ...form, codigoP: codigo, nombre, descripcion, precio, impuesto: impuesto.id, tarifa: tarifa.id };
}

// 3. COMPONENTES VISUALES PEQUEÑOS
function Carga({ text }) {
  return <div className="flex min-h-36 flex-col items-center justify-center gap-2 p-6 text-sm text-slate-500"><Spinner /><span>{text}</span></div>;
}

function Vacio({ icon: Icon = FaBoxOpen, title, detail }) {
  return <div className="flex min-h-52 flex-col items-center justify-center gap-2 p-6 text-center">
    <Icon className="text-4xl text-slate-300" aria-hidden="true" />
    <p className="font-semibold text-slate-700">{title}</p>
    {detail && <p className="max-w-sm text-sm text-slate-500">{detail}</p>}
  </div>;
}

function Accion({ title, icon: Icon, scheme = "normal", disabled, onClick }) {
  const colores = {
    normal: "bg-slate-100 text-slate-600 hover:bg-slate-200",
    editar: "bg-slate-200 text-amber-600 hover:bg-amber-100",
    mover: "bg-blue-50 text-blue-700 hover:bg-blue-100",
    items: "bg-teal-50 text-teal-700 hover:bg-teal-100",
    danger: "bg-rose-50 text-rose-600 hover:bg-rose-100",
  };
  return <button type="button" aria-label={title} title={title} disabled={disabled} onClick={onClick}
    className={"inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-35 " + colores[scheme]}>
    <Icon aria-hidden="true" />
  </button>;
}

// Modal reutilizable: React controla apertura/cierre, sin jQuery ni Bootstrap.
function Modal({ title, onClose, children, busy = false, wide = false }) {
  const label = useId();
  const box = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (prev && typeof prev.focus === "function") prev.focus();
    };
  }, []);
  useEffect(() => {
    function teclado(event) {
      if (Swal.isVisible()) return;
      if (event.key === "Escape" && !busy) { event.preventDefault(); onClose(); }
      if (event.key === "Tab") {
        const elementos = Array.from(box.current?.querySelectorAll("button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex='0']") || []);
        const primero = elementos[0], ultimo = elementos[elementos.length - 1];
        if (!primero) { event.preventDefault(); return; }
        if (event.shiftKey && (document.activeElement === primero || document.activeElement === box.current)) {
          event.preventDefault(); ultimo.focus();
        } else if (!event.shiftKey && document.activeElement === ultimo) {
          event.preventDefault(); primero.focus();
        }
      }
    }
    document.addEventListener("keydown", teclado);
    return () => document.removeEventListener("keydown", teclado);
  }, [busy, onClose]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-5"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <section tabIndex={-1} ref={box} role="dialog" aria-modal="true" aria-labelledby={label}
        className={"flex max-h-[94vh] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl outline-none " + (wide ? "max-w-6xl" : "max-w-2xl")}>
        <header className="flex shrink-0 items-center justify-between gap-3 bg-[#142234] px-4 py-3 text-white">
          <h2 id={label} className="font-semibold">{title}</h2>
          <button type="button" className="rounded-lg p-2 hover:bg-slate-700 disabled:opacity-40" aria-label="Cerrar" onClick={onClose} disabled={busy}><FaTimes /></button>
        </header>
        <div className="min-h-0 overflow-y-auto p-4 sm:p-5">{children}</div>
      </section>
    </div>, document.body
  );
}

function Campo({ label, children }) {
  return <label className="block min-w-0 space-y-1 text-xs font-semibold text-slate-600"><span>{label}</span>{children}</label>;
}

function Estado({ activo }) {
  return <span className={"inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold " + (activo ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>
    {activo ? <FaCheckCircle /> : <FaTimesCircle />} {activo ? "Activo" : "Inactivo"}
  </span>;
}

// Permite elegir un nuevo color y confirmarlo en una única solicitud HTTP.
function ColorProducto({ producto, disabled, onSave }) {
  const valorActual = colorSeguro(producto.color);
  const [borrador, setBorrador] = useState(valorActual);
  useEffect(() => { setBorrador(valorActual); }, [valorActual]);
  return (
    <div className="flex items-center gap-1">
      <input type="color" className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-1"
        aria-label={"Color de " + producto.nombre} value={borrador} disabled={disabled}
        onChange={(e) => setBorrador(e.target.value)} />
      {borrador !== valorActual && <Accion title="Guardar color" icon={FaSave} scheme="items"
        disabled={disabled} onClick={() => onSave(producto, borrador)} />}
    </div>
  );
}

// 4. FORMULARIO DE CREACIÓN Y EDICIÓN DE PRODUCTOS
function EditorProducto({ modelo, setModelo, impuestos, tarifas, categoria, busy, onClose, onSubmit }) {
  const cambiar = (key, value) => setModelo((prev) => ({ ...prev, [key]: value }));
  async function copiarNombre() {
    if (modelo.nombre.toUpperCase().length > 77) {
      await Swal.fire("Nombre demasiado largo", "Edita la descripción para que no exceda 77 caracteres.", "info");
      return;
    }
    cambiar("descripcion", modelo.nombre);
  }
  return (
    <Modal title={modelo.id === 0 ? "Nuevo producto / servicio" : "Editar producto / servicio"} onClose={onClose} busy={busy}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="rounded-lg border border-teal-100 bg-teal-50 px-3 py-2 text-xs text-teal-800">
          <FaFolderOpen className="mr-1 inline" aria-hidden="true" /> Categoría: <strong>{categoria?.nombre}</strong>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo label="Código del producto"><input className={input} value={modelo.codigoP} onChange={(e) => cambiar("codigoP", e.target.value)} required /></Campo>
          <Campo label="Precio ($)"><input type="number" min="0" step="any" className={input} value={modelo.precio} onChange={(e) => cambiar("precio", e.target.value)} required /></Campo>
          <div className="sm:col-span-2"><Campo label="Nombre"><input className={input} value={modelo.nombre} onChange={(e) => cambiar("nombre", e.target.value)} required /></Campo></div>
          <div className="sm:col-span-2">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="producto-descripcion" className="text-xs font-semibold text-slate-600">Descripción ({modelo.descripcion.length}/77)</label>
              <button type="button" onClick={copiarNombre} className="flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"><FaCopy /> Copiar nombre</button>
            </div>
            <textarea id="producto-descripcion" required rows={3} maxLength={77} className={input} value={modelo.descripcion} onChange={(e) => cambiar("descripcion", e.target.value)} />
          </div>
          <Campo label="Impuesto"><select className={input} required value={modelo.impuesto} onChange={(e) => cambiar("impuesto", e.target.value)}>
            <option value="">Selecciona un impuesto</option>{impuestos.map((i) => <option key={i.id} value={idTexto(i.id)}>{etiqueta(i)}</option>)}
          </select></Campo>
          <Campo label="Tarifa de IVA"><select className={input} required value={modelo.tarifa} onChange={(e) => cambiar("tarifa", e.target.value)}>
            <option value="">Selecciona una tarifa</option>{tarifas.map((t) => <option key={t.id} value={idTexto(t.id)}>{etiqueta(t)}</option>)}
          </select></Campo>
        </div>
        <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
          <label className="flex min-h-10 items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-teal-700" checked={modelo.inventario} onChange={(e) => cambiar("inventario", e.target.checked)} /> Control de inventario
          </label>
          <label className="flex min-h-10 items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-teal-700" checked={modelo.activo} onChange={(e) => cambiar("activo", e.target.checked)} /> Producto activo
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">Color de catálogo
            <input type="color" className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-1" value={colorSeguro(modelo.color)} onChange={(e) => cambiar("color", e.target.value)} />
          </label>
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" className={btn} onClick={onClose} disabled={busy}>Cancelar</button>
          <button type="submit" className={primary} disabled={busy}><FaSave /> {busy ? "Guardando..." : "Grabar"}</button>
        </footer>
      </form>
    </Modal>
  );
}

// 5. ARTÍCULOS ASOCIADOS AL PRODUCTO (receta / componentes de inventario).
// Se utilizan las firmas exactas de los servicios migrados desde Angular.
function ItemsProducto({ producto, agenciaId, servicios, onClose }) {
  const [busqueda, setBusqueda] = useState("");
  const [encontrados, setEncontrados] = useState([]);
  const [asociados, setAsociados] = useState([]);
  const [cantidades, setCantidades] = useState({});
  const [cargando, setCargando] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState("");
  const [busquedaHecha, setBusquedaHecha] = useState(false);
  const lock = useRef(false);
  const req = useRef(0);
  const reqAsociados = useRef(0);
  const mounted = useRef(false);
  const { serviceArticulos, serviceProductoArticulo } = servicios;

  async function cargarAsociados() {
    const ticket = ++reqAsociados.current;
    const res = await serviceProductoArticulo.verAriculos(producto.id);
    const data = res?.data ?? res;
    const modelo = Array.isArray(data) ? data[0] : data;
    const lista = Array.isArray(data) && data.length === 0 ? [] : modelo?.articulos;
    if (!Array.isArray(lista)) throw new Error("La respuesta no contiene los artículos asociados.");
    if (mounted.current && ticket === reqAsociados.current) setAsociados(lista);
  }

  useEffect(() => {
    mounted.current = true;
    cargarAsociados().catch((err) => { if (mounted.current) setFallo(mensajeError(err)); })
      .finally(() => { if (mounted.current) setCargando(false); });
    return () => { mounted.current = false; req.current += 1; reqAsociados.current += 1; };
    // La ventana se monta nuevamente al cambiar de producto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [producto.id]);

  async function buscar(e) {
    e.preventDefault();
    const criterio = busqueda.trim().toUpperCase();
    if (criterio.length < 2) { await Swal.fire("Buscar artículo", "Ingresa al menos dos caracteres.", "info"); return; }
    const ticket = ++req.current;
    setBuscando(true); setBusquedaHecha(true); setEncontrados([]);
    try {
      const res = await serviceArticulos.localizaArticulo(agenciaId, criterio);
      if (mounted.current && ticket === req.current) setEncontrados(leerLista(res, "artículos"));
    } catch (err) {
      if (mounted.current && ticket === req.current) await errorAlerta("No se pudo buscar", err);
    } finally {
      if (mounted.current && ticket === req.current) setBuscando(false);
    }
  }

  async function modificarArticulo(articulo, quitar = false) {
    if (lock.current) return;
    let cantidad;
    if (!quitar) {
      cantidad = Number(cantidades[articulo.id]);
      if (!Number.isFinite(cantidad) || cantidad <= 0) {
        await Swal.fire("Cantidad incorrecta", "La cantidad debe ser mayor que cero.", "warning");
        return;
      }
    }
    lock.current = true;
    setOcupado(true);
    try {
      if (quitar) {
        const ok = await Swal.fire({ title: "Quitar artículo", text: "¿Retirar " + articulo.nombre + " de este producto?", icon: "question", showCancelButton: true, confirmButtonText: "Quitar", cancelButtonText: "Cancelar" });
        if (!ok.isConfirmed) return;
        await serviceProductoArticulo.DropArticulo(articulo.id, producto.id);
      } else {
        await serviceProductoArticulo.anadirArticulo(articulo.id, producto.id, { cantidad });
      }
      try {
        await cargarAsociados();
        setFallo("");
      } catch (err) {
        setFallo("El cambio se realizó, pero no se pudo refrescar la lista: " + mensajeError(err));
      }
      if (!quitar) setCantidades((prev) => ({ ...prev, [articulo.id]: "" }));
      await exito(quitar ? "Artículo retirado" : "Artículo agregado");
    } catch (err) {
      await errorAlerta("No se pudo modificar el artículo", err);
    } finally {
      lock.current = false;
      if (mounted.current) setOcupado(false);
    }
  }

  return (
    <Modal title={"Artículos de " + producto.nombre} onClose={onClose} busy={ocupado} wide>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={panel + " p-3"}>
          <h3 className="mb-3 font-bold text-slate-800">Buscar artículos disponibles</h3>
          <form onSubmit={buscar} className="flex gap-2">
            <input className={input} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre del artículo" aria-label="Buscar artículo" />
            <button className={primary} type="submit" disabled={buscando}><FaSearch /> Buscar</button>
          </form>
          {buscando ? <Carga text="Buscando artículos..." /> : encontrados.length ? (
            <div className="mt-3 max-h-[52vh] overflow-auto">
              <table className="min-w-[480px] w-full text-left">
                <thead className="sticky top-0 bg-slate-100"><tr><th className={head}>Artículo</th><th className={head}>Stock</th><th className={head}>Medida</th><th className={head}>Cantidad</th><th className={head}>Añadir</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{encontrados.map((a) => (
                  <tr key={a.id}>
                    <td className={cell}><strong>{a.nombre}</strong><p className="text-slate-500">{a.descripcion}</p></td>
                    <td className={cell + (Number(a.stock) <= 0 ? " font-bold text-rose-600" : "")}>{a.stock ?? "—"}</td>
                    <td className={cell}>{a.medida?.nombre ?? "—"}</td>
                    <td className={cell}><input type="number" min="0" step="any" className="w-20 rounded border border-slate-300 p-2" value={cantidades[a.id] ?? ""} aria-label={"Cantidad para " + a.nombre} onChange={(e) => setCantidades((prev) => ({ ...prev, [a.id]: e.target.value }))} /></td>
                    <td className={cell}><Accion title="Añadir artículo" icon={FaPlus} scheme="items" disabled={ocupado} onClick={() => modificarArticulo(a)} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <Vacio title={busquedaHecha ? "Sin artículos encontrados" : "Busca un artículo"} detail="Escribe dos caracteres o más." />}
        </section>
        <section className={panel + " p-3"}>
          <h3 className="mb-3 font-bold text-slate-800">Artículos asociados ({asociados.length})</h3>
          {fallo && <div className="mb-3 rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{fallo}</div>}
          {cargando ? <Carga text="Cargando artículos del producto..." /> : asociados.length ? (
            <div className="max-h-[52vh] overflow-auto">
              <table className="min-w-[470px] w-full">
                <thead className="sticky top-0 bg-slate-100"><tr><th className={head}>Artículo</th><th className={head}>Stock</th><th className={head}>Medida</th><th className={head}>Cantidad</th><th className={head}>Quitar</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{asociados.map((a) => (
                  <tr key={a.id}>
                    <td className={cell}><strong>{a.nombre}</strong><p>{a.descripcion}</p></td>
                    <td className={cell}>{a.stock ?? "—"}</td><td className={cell}>{a.medida?.nombre ?? "—"}</td>
                    <td className={cell}>{a.productoarticulo?.cantidad ?? "—"}</td>
                    <td className={cell}><Accion title={"Quitar " + a.nombre} icon={FaTrash} scheme="danger" disabled={ocupado} onClick={() => modificarArticulo(a, true)} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <Vacio title="No hay artículos asociados" detail="Busca y añade artículos para componer este producto." />}
        </section>
      </div>
      <div className="mt-4 flex justify-end"><button className={btn} disabled={ocupado} onClick={onClose} type="button">Cerrar</button></div>
    </Modal>
  );
}

// 6. MANTENIMIENTO DE CATEGORÍAS
// Contrato del formulario Angular: { id, nombre, activo, agencia }.
// El listado general incluye las categorías inactivas y usa get_catgoria.
// El catálogo principal continúa utilizando get_categoriaProductos.

// Conserva la representación de activo de las categorías existentes.
// Si el servidor devuelve booleanos (o todavía no hay categorías), usa boolean.
function valorActivoCategoria(marcado, ejemplo) {
  if (typeof ejemplo === "number") return marcado ? 1 : 0;
  if (typeof ejemplo === "string") {
    const v = ejemplo.trim();
    const lower = v.toLowerCase();
    if (lower === "1" || lower === "0") return marcado ? "1" : "0";
    if (lower === "true" || lower === "false") return marcado ? "true" : "false";
    if (["si", "sí", "no"].includes(lower)) {
      const resultado = marcado ? "SI" : "NO";
      return v === v.toUpperCase() ? resultado : resultado.toLowerCase();
    }
  }
  return Boolean(marcado);
}

function prepararCategoria(form, agenciaId, categorias) {
  const nombre = texto(form.nombre).trim().toUpperCase();
  if (!nombre) throw new Error("Ingresa el nombre de la categoría.");
  if (agenciaId == null || idTexto(agenciaId) === "") throw new Error("No se pudo identificar la agencia.");
  if (categorias.some((c) => idTexto(c.id) !== idTexto(form.id) && texto(c.nombre).trim().toUpperCase() === nombre)) {
    throw new Error("Ya existe una categoría con ese nombre.");
  }
  const actual = categorias.find((c) => idTexto(c.id) === idTexto(form.id));
  const ejemplo = actual?.activo ?? categorias.find((c) => c.activo != null)?.activo;
  // Se envían solo los cuatro campos del Angular; se toma agencia del JWT.
  return { id: form.id, nombre, activo: valorActivoCategoria(form.activo, ejemplo), agencia: agenciaId };
}

function MantenimientoCategorias({ agenciaId, onActualizar, onClose }) {
  const [categorias, setCategorias] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [form, setForm] = useState({ id: 0, nombre: "", activo: true });
  const [ocupado, setOcupado] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [listaOk, setListaOk] = useState(false);
  const [errorCarga, setErrorCarga] = useState("");
  const lock = useRef(false);
  const peticion = useRef(0);
  const montado = useRef(false);
  const editando = form.id !== 0;

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase("es");
    return categorias.filter((c) =>
      texto(c.nombre).toLocaleLowerCase("es").includes(q) &&
      (filtro === "todos" || esVerdadero(c.activo) === (filtro === "activos"))
    );
  }, [categorias, busqueda, filtro]);

  // Solicitud independiente del catálogo principal. Descarta respuestas obsoletas.
  async function cargarLista() {
    const ticket = ++peticion.current;
    const res = await serviceCategoria.get_catgoria(agenciaId);
    const lista = leerLista(res, "categorías");
    if (montado.current && ticket === peticion.current) {
      setCategorias(lista);
      setListaOk(true);
    }
  }

  useEffect(() => {
    montado.current = true;
    setCargando(true); setErrorCarga("");
    const ticket = peticion.current + 1;
    cargarLista()
      .catch((err) => { if (montado.current && ticket === peticion.current) { setListaOk(false); setErrorCarga(mensajeError(err)); } })
      .finally(() => { if (montado.current && ticket === peticion.current) setCargando(false); });
    return () => { montado.current = false; peticion.current += 1; };
    // El modal se desmonta al cerrar y el módulo se reinicia al cambiar agencia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agenciaId]);

  function nuevo() {
    if (lock.current) return;
    setForm({ id: 0, nombre: "", activo: true });
  }

  function editar(c) {
    if (lock.current || !listaOk) return;
    setForm({ id: c.id, nombre: texto(c.nombre), activo: esVerdadero(c.activo) });
  }

  async function actualizarListas() {
    // El listado de mantenimiento y el catálogo de ventas usan endpoints
    // diferentes; refrescar ambos sin volver a consultar impuestos y tarifas.
    const resultados = await Promise.allSettled([cargarLista(), onActualizar()]);
    const errores = [];
    if (resultados[0].status === "rejected") {
      setListaOk(false);
      errores.push("Mantenimiento: " + mensajeError(resultados[0].reason));
    }
    if (resultados[1].status === "rejected") errores.push("Catálogo: " + mensajeError(resultados[1].reason));
    return errores.join(" · ");
  }

  async function recargar() {
    if (lock.current) return;
    lock.current = true; setOcupado(true); setErrorCarga("");
    try { setErrorCarga(await actualizarListas()); }
    finally { lock.current = false; if (montado.current) setOcupado(false); }
  }

  async function guardar(e) {
    e.preventDefault();
    if (lock.current || !listaOk) return;
    let payload;
    try { payload = prepararCategoria(form, agenciaId, categorias); }
    catch (err) { await Swal.fire("Verifica los datos", err.message, "warning"); return; }

    lock.current = true; setOcupado(true); setErrorCarga("");
    try {
      if (editando) await serviceCategoria.EditarCategoria(payload);
      else await serviceCategoria.CrearCatgoria(payload);

      const errores = await actualizarListas();
      if (errores) setErrorCarga("Categoría guardada; no se pudo refrescar toda la información. " + errores);
      setForm({ id: 0, nombre: "", activo: true });
      await exito(editando ? "Categoría actualizada" : "Categoría creada");
    } catch (err) {
      await errorAlerta("No se pudo guardar la categoría", err);
    } finally {
      lock.current = false;
      if (montado.current) setOcupado(false);
    }
  }

  return (
    <Modal title="Mantenimiento de categorías" wide busy={ocupado} onClose={() => { if (!lock.current) onClose(); }}>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className={panel + " overflow-hidden"}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800"><FaFolderOpen className="text-teal-700" /> Categorías ({categorias.length})</h3>
            <button type="button" className={btn} disabled={ocupado || cargando} onClick={recargar}><FaSyncAlt /> Recargar</button>
          </div>

          <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_150px]">
            <div className="relative">
              <FaSearch className="absolute left-3 top-3.5 text-slate-400" />
              <input type="search" className={input + " pl-9"} placeholder="Buscar categoría" aria-label="Buscar categoría" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </div>
            <select aria-label="Filtrar categorías por estado" className={input} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
              <option value="todos">Todos los estados</option>
              <option value="activos">Activas</option>
              <option value="inactivos">Inactivas</option>
            </select>
          </div>

          {errorCarga && <p role="alert" className="mx-3 mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{errorCarga}</p>}
          {cargando ? <Carga text="Cargando todas las categorías..." /> : visibles.length ? (
            <div className="max-h-[45vh] overflow-auto">
              <table className="w-full text-left">
                <thead className="sticky top-0 bg-slate-100">
                  <tr><th className={head}>Nombre</th><th className={head}>Estado</th><th className={head + " text-right"}>Editar</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibles.map((c) => (
                    <tr key={c.id} className={idTexto(form.id) === idTexto(c.id) ? "bg-teal-50" : "hover:bg-slate-50"}>
                      <td className={cell}><p className="break-words font-semibold text-slate-800">{c.nombre}</p></td>
                      <td className={cell}><Estado activo={esVerdadero(c.activo)} /></td>
                      <td className={cell + " text-right"}><Accion title={"Editar " + c.nombre} icon={FaPen} scheme="editar" disabled={ocupado || !listaOk} onClick={() => editar(c)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Vacio icon={FaFolderOpen} title={categorias.length ? "Sin coincidencias" : errorCarga ? "No se pudo cargar la lista" : "Sin categorías"} detail={categorias.length ? "Intenta con otro nombre o estado." : errorCarga ? "Presiona Recargar para reintentar." : "Registra una categoría de productos."} />}
        </section>

        <section className={panel + " self-start p-4"}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-bold text-slate-800">{editando ? <FaPen className="text-amber-600" /> : <FaPlus className="text-teal-700" />} {editando ? "Editar categoría" : "Nueva categoría"}</h3>
            {editando && <button type="button" className={btn} disabled={ocupado} onClick={nuevo}><FaPlus /> Nueva</button>}
          </div>

          <form className="space-y-4" onSubmit={guardar}>
            <Campo label="Nombre de la categoría">
              <input className={input} required disabled={ocupado || cargando} value={form.nombre} onChange={(e) => setForm((p) => ({ ...p, nombre: e.target.value }))} placeholder="Ej. BEBIDAS" />
            </Campo>

            <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm font-semibold text-slate-700">
              <span>Categoría activa</span>
              <input type="checkbox" className="h-5 w-5 accent-teal-700" checked={form.activo} disabled={ocupado || cargando} onChange={(e) => setForm((p) => ({ ...p, activo: e.target.checked }))} />
            </label>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={nuevo} className={btn} disabled={ocupado}>Limpiar</button>
              <button type="submit" className={primary} disabled={ocupado || cargando || !listaOk || !form.nombre.trim()}>
                <FaSave /> {ocupado ? "Procesando..." : "Guardar categoría"}
              </button>
            </div>
          </form>
        </section>
      </div>
      <footer className="mt-4 flex justify-end"><button type="button" className={btn} disabled={ocupado} onClick={onClose}>Cerrar</button></footer>
    </Modal>
  );
}

// 7. MÓDULO PRINCIPAL: filtros, solicitudes y mutaciones.
function ModuloProductos({ sesion, servicios }) {
  const navigate = useNavigate();
  const [categorias, setCategorias] = useState([]);
  const [impuestos, setImpuestos] = useState([]);
  const [tarifas, setTarifas] = useState([]);
  const [productos, setProductos] = useState([]);
  const [categoriaId, setCategoriaId] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("todos");
  const [cargandoInicial, setCargandoInicial] = useState(true);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [configOk, setConfigOk] = useState(false);
  const [errorInicial, setErrorInicial] = useState("");
  const [errorProductos, setErrorProductos] = useState("");
  const [reloadInicial, setReloadInicial] = useState(0);
  const [reloadProductos, setReloadProductos] = useState(0);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(null);
  const [ocupado, setOcupado] = useState("");
  const lock = useRef(false);
  const fileInput = useRef(null);
  const productoImagen = useRef(null);
  const [destino, setDestino] = useState("");
  const categoria = categorias.find((c) => idTexto(c.id) === categoriaId);

  // Los servicios se importan por defecto; las propiedades permiten inyectar
  // otros adaptadores para pruebas sin cambiar la interfaz.
  const itemsDisponibles = !!(servicios.serviceArticulos?.localizaArticulo &&
    servicios.serviceProductoArticulo?.verAriculos &&
    servicios.serviceProductoArticulo?.anadirArticulo &&
    servicios.serviceProductoArticulo?.DropArticulo);
  const imagenesDisponibles = !!servicios.subirImagenesArchivos?.subirImagenesProductos;

  useEffect(() => {
    let vigente = true;
    setCargandoInicial(true); setErrorInicial(""); setConfigOk(false);
    Promise.allSettled([
      serviceCategoria.get_categoriaProductos(sesion.agenciaId),
      serviceProducto.tarifas(), serviceProducto.impuestos(),
    ]).then((res) => {
      if (!vigente) return;
      const etiquetas = ["categorías", "tarifas", "impuestos"];
      const listas = res.map((r, i) => {
        try { if (r.status !== "fulfilled") throw r.reason; return { lista: leerLista(r.value, etiquetas[i]), error: "" }; }
        catch (err) { return { lista: [], error: etiquetas[i] + ": " + mensajeError(err) }; }
      });
      setCategorias(listas[0].lista);
      setTarifas(listas[1].lista);
      setImpuestos(listas[2].lista);
      setConfigOk(!listas[1].error && !listas[2].error && listas[1].lista.length > 0 && listas[2].lista.length > 0);
      setCategoriaId((old) => listas[0].lista.some((c) => idTexto(c.id) === old) ? old : idTexto(listas[0].lista[0]?.id));
      setErrorInicial(listas.filter((x) => x.error).map((x) => x.error).join(" · "));
    }).finally(() => { if (vigente) setCargandoInicial(false); });
    return () => { vigente = false; };
  }, [sesion.agenciaId, reloadInicial]);

  useEffect(() => {
    let vigente = true;
    setProductos([]); setErrorProductos("");
    if (!categoria) { setCargandoProductos(false); return () => { vigente = false; }; }
    setCargandoProductos(true);
    serviceProducto.listarProductos(categoria.id)
      .then((r) => { if (vigente) setProductos(leerLista(r, "productos")); })
      .catch((err) => { if (vigente) setErrorProductos(mensajeError(err)); })
      .finally(() => { if (vigente) setCargandoProductos(false); });
    return () => { vigente = false; };
  }, [categoria, reloadProductos]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase("es");
    return productos.filter((p) =>
      (estado === "todos" || esVerdadero(p.activo) === (estado === "activos")) &&
      [p.nombre, p.codigoP, p.descripcion].some((x) => texto(x).toLocaleLowerCase("es").includes(q))
    );
  }, [productos, busqueda, estado]);

  function seleccionarCategoria(id) {
    if (lock.current || id === categoriaId) return;
    setProductos([]); setErrorProductos(""); setBusqueda(""); setCategoriaId(id);
    setCargandoProductos(!!id);
  }

  // Recargar exclusivamente el catálogo de la agencia después de mantenerlo.
  async function actualizarCategorias() {
    const res = await serviceCategoria.get_categoriaProductos(sesion.agenciaId);
    const lista = leerLista(res, "categorías");
    setCategorias(lista);
    setCategoriaId((old) => lista.some((c) => idTexto(c.id) === old) ? old : idTexto(lista[0]?.id));
  }

  function cerrarModal() { if (!lock.current) setModal(null); }

  function abrirEditor(p = null) {
    if (!categoria || lock.current) return;
    setForm(p ? formularioEditar(p, categoria.id) : nuevoFormulario(categoria.id));
    setModal({ tipo: "editor" });
  }

  // Evita guardar dos veces y vuelve a consultar la categoría actual.
  async function mutar(mensaje, accion, cerrar = false) {
    if (lock.current) return false;
    lock.current = true; setOcupado(mensaje);
    try {
      await accion();
      if (cerrar) setModal(null);
      setReloadProductos((n) => n + 1);
      return true;
    } catch (err) {
      await errorAlerta("No se pudo completar la operación", err);
      return false;
    } finally {
      lock.current = false; setOcupado("");
    }
  }

  async function guardar(e) {
    e.preventDefault();
    if (lock.current) return;
    let payload;
    try { payload = prepararProducto(form, impuestos, tarifas); }
    catch (err) { await Swal.fire("Verifica los datos", err.message, "warning"); return; }
    const nuevo = form.id === 0;
    const ok = await mutar("Guardando producto...", () => nuevo ?
      serviceProducto.grabarProducto(payload) : serviceProducto.actualizarProducto(payload, form.id), true);
    if (ok) await exito(nuevo ? "Producto creado" : "Producto actualizado");
  }

  async function moverCategoria(e) {
    e.preventDefault();
    const nueva = categorias.find((c) => idTexto(c.id) === destino);
    if (!nueva || !modal?.producto || destino === categoriaId) return;
    const p = modal.producto;
    const ok = await mutar("Cambiando categoría...", () => serviceProducto.actualizarCtegoriaProducto(nueva, p.id), true);
    if (ok) await exito("Categoría actualizada");
  }

  async function cambiarColor(p, color) {
    if (!colorValido(color) || lock.current) return;
    await mutar("Actualizando color...", () => serviceProducto.cambiadeColor({ color }, p.id));
  }

  function elegirImagen(p) {
    if (!sesion.imagenes || !imagenesDisponibles || lock.current) return;
    productoImagen.current = p.id;
    fileInput.current?.click();
  }

  async function cargarImagen(event) {
    const file = event.target.files?.[0];
    const id = productoImagen.current;
    event.target.value = "";
    if (!file || id == null || !sesion.imagenes || !imagenesDisponibles) return;
    if (file.type !== "image/png" || file.size > 100001) {
      await Swal.fire("Imagen inválida", "Selecciona un archivo PNG de máximo 100 KB.", "warning");
      return;
    }
    const ok = await mutar("Subiendo imagen...", () =>
      servicios.subirImagenesArchivos.subirImagenesProductos(file, id, "productos/upimaproductos/" + id));
    if (ok) await exito("Imagen cargada correctamente");
  }

  // Las mismas acciones se utilizan en la tabla y en las tarjetas móviles.
  function accionesProducto(p) {
    return (
      <div className="flex items-center gap-1.5">
                            <Accion title="Editar producto" icon={FaPen} scheme="editar" disabled={!!ocupado || !configOk} onClick={() => abrirEditor(p)} />
                            <Accion title="Cambiar categoría" icon={FaExchangeAlt} scheme="mover" disabled={!!ocupado || categorias.length < 2} onClick={() => { setDestino(""); setModal({ tipo: "mover", producto: p }); }} />
                            <Accion title={itemsDisponibles ? "Artículos de inventario" : "Artículos: servicio pendiente de conectar"} icon={FaBoxOpen} scheme="items" disabled={!!ocupado || !itemsDisponibles || !esVerdadero(p.inventario)} onClick={() => setModal({ tipo: "items", producto: p })} />
                            {sesion.imagenes && <Accion title={imagenesDisponibles ? "Subir imagen PNG" : "Imágenes: servicio pendiente de conectar"} icon={FaImage} disabled={!!ocupado || !imagenesDisponibles} onClick={() => elegirImagen(p)} />}
                          </div>
    );
  }

  return (
    <div className="min-h-screen min-w-0 bg-slate-100 text-slate-800">
      <nav className="flex flex-wrap items-center justify-between gap-3 bg-[#142234] px-4 py-4 text-white sm:px-6">
        <span className="flex items-center gap-2 text-sm font-bold uppercase"><FaLayerGroup /> Módulo productos / servicios</span>
        <button type="button" onClick={() => navigate("/dashboard")} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-3 py-2 text-sm font-semibold hover:bg-slate-600"><FaArrowLeft /> Menú principal</button>
      </nav>

      <main className="mx-auto w-full max-w-[1800px] space-y-4 p-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Productos y servicios</h1>{sesion.empresa && <p className="mt-1 text-sm text-slate-500">{sesion.empresa}</p>}</div>
          <button type="button" className={btn} disabled={!!ocupado || cargandoInicial} onClick={() => setReloadInicial((n) => n + 1)}><FaSyncAlt /> Actualizar</button>
        </div>

        {errorInicial && <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">No se cargó toda la configuración. {errorInicial}</div>}

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className={panel + " overflow-hidden"}>
            <div className="border-b border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-2 font-bold text-slate-800"><FaFolderOpen className="text-teal-700" /> Categorías ({categorias.length})</div>
              <button type="button" className={btn + " mt-3 w-full"} disabled={!!ocupado || cargandoInicial} onClick={() => setModal({ tipo: "categorias" })}>
                <FaPen className="text-amber-600" /> Mantener categorías
              </button>
            </div>
            {cargandoInicial ? <Carga text="Cargando categorías..." /> : (
              <>
                <div className="p-3 lg:hidden">
                  <label className="text-xs font-semibold text-slate-500">Selecciona una categoría
                    <select className={input + " mt-1"} value={categoriaId} disabled={!!ocupado} onChange={(e) => seleccionarCategoria(e.target.value)}>
                      <option value="">Selecciona</option>
                      {categorias.map((c) => <option key={c.id} value={idTexto(c.id)}>{c.nombre}</option>)}
                    </select>
                  </label>
                </div>
                <div className="hidden max-h-[70vh] overflow-auto p-2 lg:block">
                  {categorias.length === 0 && <p className="p-3 text-sm text-slate-500">No hay categorías registradas.</p>}
                  {categorias.map((c) => (
                    <button key={c.id} type="button" disabled={!!ocupado} aria-pressed={categoriaId === idTexto(c.id)} onClick={() => seleccionarCategoria(idTexto(c.id))}
                      className={"mb-1 flex w-full items-center justify-between gap-2 rounded-lg px-3 py-3 text-left text-xs font-semibold " + (categoriaId === idTexto(c.id) ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-100")}>
                      <span className="break-words">{texto(c.nombre).toUpperCase()}</span><FaChevronRight className="shrink-0 text-[10px]" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>

          <section className={panel + " overflow-hidden"}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
              <div className="min-w-0"><h2 className="break-words font-bold text-slate-900">{categoria?.nombre || "Selecciona una categoría"}</h2><p className="mt-1 text-xs text-slate-500">{cargandoProductos ? "Cargando productos..." : productos.length + " productos / servicios"}</p></div>
              <button type="button" onClick={() => abrirEditor()} disabled={!categoria || !configOk || cargandoInicial || !!ocupado} className={primary}><FaPlus /> Nuevo producto / servicio</button>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 p-3">
              <div className="relative min-w-[160px] flex-1"><FaSearch className="absolute left-3 top-3.5 text-slate-400" /><input aria-label="Buscar producto" className={input + " pl-9"} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre, código o descripción" /></div>
              <select aria-label="Filtrar por estado" className={input + " sm:max-w-[170px]"} value={estado} onChange={(e) => setEstado(e.target.value)}><option value="todos">Todos los estados</option><option value="activos">Activos</option><option value="inactivos">Inactivos</option></select>
              <button type="button" onClick={() => setReloadProductos((n) => n + 1)} className={btn} disabled={!categoria || cargandoProductos || !!ocupado}><FaSyncAlt /> Recargar</button>
            </div>

            {!configOk && !cargandoInicial && <p className="border-b border-amber-100 bg-amber-50 p-3 text-xs text-amber-800">Para crear o editar productos se necesitan impuestos y tarifas de IVA disponibles.</p>}
            {(!itemsDisponibles || (sesion.imagenes && !imagenesDisponibles)) && <p className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
              {!itemsDisponibles && "Los ítems de inventario requieren conectar sus servicios. "}
              {sesion.imagenes && !imagenesDisponibles && "La carga PNG requiere conectar el servicio de archivos."}
            </p>}

            {cargandoProductos || cargandoInicial ? <Carga text="Cargando productos..." /> : errorProductos ? (
              <div className="p-5"><p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{errorProductos}</p></div>
            ) : !categoria ? <Vacio title="Selecciona una categoría" detail="Los productos aparecerán en este panel." /> : !visibles.length ? (
              <Vacio title={productos.length ? "Sin coincidencias" : "Sin productos en esta categoría"} detail={productos.length ? "Prueba con otra búsqueda o filtro." : "Utiliza Nuevo producto / servicio para registrar el primero."} />
            ) : (
              <>
              {/* Tarjetas de producto para celulares y tabletas pequeñas. */}
              <div className="grid gap-3 bg-slate-50 p-3 md:hidden">
                {visibles.map((p) => (
                  <article key={p.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-mono text-slate-500">{p.codigoP}</p>
                        <h3 className="mt-1 break-words text-sm font-bold text-slate-900">{texto(p.nombre).toUpperCase()}</h3>
                        <p className="mt-1 break-words text-xs text-slate-500">{p.descripcion}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-bold text-slate-900">{precioVisible(p.precio)}</p>
                        <div className="mt-1"><Estado activo={esVerdadero(p.activo)} /></div>
                      </div>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-700">
                      <div><dt className="text-slate-500">Impuesto</dt><dd>{etiqueta(p.impuesto)}</dd></div>
                      <div><dt className="text-slate-500">Tarifa IVA</dt><dd>{etiqueta(p.tarifa)}</dd></div>
                      <div><dt className="text-slate-500">Inventario</dt><dd>{esVerdadero(p.inventario) ? "Sí" : "No"}</dd></div>
                      {sesion.imagenes && <div><dt className="text-slate-500">Imagen</dt><dd>{p.image ? "Cargada" : "Sin imagen"}</dd></div>}
                    </dl>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <ColorProducto producto={p} disabled={!!ocupado} onSave={cambiarColor} />
                      {accionesProducto(p)}
                    </div>
                  </article>
                ))}
                <p className="px-1 text-xs text-slate-500">Mostrando {visibles.length} de {productos.length} productos.</p>
              </div>

              {/* Tabla compacta para escritorio y tabletas grandes. */}
              <div className="hidden overflow-x-auto md:block">
                <table className="min-w-[940px] w-full text-left">
                  <thead className="bg-slate-100">
                    <tr>
                      {sesion.imagenes && <th scope="col" className={head}>Imagen</th>}
                      <th scope="col" className={head}>Código</th><th scope="col" className={head}>Producto / servicio</th>
                      <th scope="col" className={head + " text-right"}>Precio</th><th scope="col" className={head}>Estado</th>
                      <th scope="col" className={head}>Inventario</th><th scope="col" className={head}>Impuesto</th><th scope="col" className={head}>Tarifa IVA</th>
                      <th scope="col" className={head}>Color</th><th scope="col" className={head}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibles.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        {sesion.imagenes && <td className={cell}>{p.image ? <span title="Tiene imagen" className="text-emerald-600"><FaCheckCircle /></span> : <span title="Sin imagen" className="text-slate-400"><FaTimesCircle /></span>}</td>}
                        <td className={cell + " whitespace-nowrap font-mono"}>{p.codigoP}</td>
                        <td className={cell + " min-w-[180px] max-w-[360px]"}><p className="font-semibold text-slate-900">{texto(p.nombre).toUpperCase()}</p><p className="mt-1 break-words text-xs text-slate-500">{p.descripcion}</p></td>
                        <td className={cell + " whitespace-nowrap text-right font-bold text-slate-900"}>{precioVisible(p.precio)}</td>
                        <td className={cell}><Estado activo={esVerdadero(p.activo)} /></td>
                        <td className={cell}>{esVerdadero(p.inventario) ? "Sí" : "No"}</td>
                        <td className={cell}>{etiqueta(p.impuesto)}</td><td className={cell}>{etiqueta(p.tarifa)}</td>
                        <td className={cell}><ColorProducto producto={p} disabled={!!ocupado} onSave={cambiarColor} /></td>
                        <td className={cell}>
                          {accionesProducto(p)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <footer className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">Mostrando {visibles.length} de {productos.length} productos.</footer>
              </div>
              </>
            )}
          </section>
        </div>
      </main>

      <input type="file" hidden ref={fileInput} accept="image/png" onChange={cargarImagen} />

      {modal?.tipo === "categorias" && <MantenimientoCategorias agenciaId={sesion.agenciaId} onActualizar={actualizarCategorias} onClose={cerrarModal} />}

      {modal?.tipo === "editor" && form && <EditorProducto modelo={form} setModelo={setForm} impuestos={impuestos} tarifas={tarifas} categoria={categoria} busy={!!ocupado} onClose={cerrarModal} onSubmit={guardar} />}

      {modal?.tipo === "mover" && <Modal title="Cambiar categoría" onClose={cerrarModal} busy={!!ocupado}>
        <form onSubmit={moverCategoria} className="space-y-4">
          <p className="text-sm text-slate-600">Producto: <strong className="text-slate-900">{modal.producto.nombre}</strong></p>
          <Campo label="Categoría de destino"><select className={input} required value={destino} onChange={(e) => setDestino(e.target.value)}><option value="">Selecciona la categoría</option>{categorias.filter((c) => idTexto(c.id) !== categoriaId).map((c) => <option key={c.id} value={idTexto(c.id)}>{c.nombre}</option>)}</select></Campo>
          <footer className="flex justify-end gap-2"><button type="button" className={btn} onClick={cerrarModal} disabled={!!ocupado}>Cancelar</button><button type="submit" className={primary} disabled={!destino || !!ocupado}><FaExchangeAlt /> Mover producto</button></footer>
        </form>
      </Modal>}

      {modal?.tipo === "items" && itemsDisponibles && <ItemsProducto producto={modal.producto} agenciaId={sesion.agenciaId} servicios={servicios} onClose={cerrarModal} />}

      {ocupado && createPortal(<div role="status" className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-slate-950/60 p-5 text-white"><Spinner /><p className="rounded-lg bg-slate-900 px-4 py-2 font-semibold">{ocupado}</p></div>, document.body)}
    </div>
  );
}

// 8. EXPORTACIÓN PARA EL ROUTER.
// Los tres servicios adicionales ya están migrados y conectados por defecto.
export default function ProductosServicios({
  serviceArticulos = articulosApi,
  serviceProductoArticulo = productoArticuloApi,
  subirImagenesArchivos = archivosApi,
} = {}) {
  const navigate = useNavigate();
  const [sesion] = useState(leerSesion);
  const servicios = useMemo(() => ({ serviceArticulos, serviceProductoArticulo, subirImagenesArchivos }), [serviceArticulos, serviceProductoArticulo, subirImagenesArchivos]);
  if (!sesion) return <div className="m-4 rounded-xl border border-slate-200 bg-white p-6 text-center">
    <Vacio title="Sesión no disponible" detail="Inicia sesión para acceder al catálogo de tu agencia." />
    <button type="button" className={primary} onClick={() => navigate("/login")}>Iniciar sesión</button>
  </div>;
  return <ModuloProductos key={sesion.agenciaId} sesion={sesion} servicios={servicios} />;
}
