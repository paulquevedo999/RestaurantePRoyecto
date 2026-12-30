// QSoft - Administración de clientes y proveedores (React / JavaScript).
// Ruta sugerida: src/pages/clientes/Clientes.js
// Conserva los servicios Axios y las propiedades del formulario de Angular.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import Swal from "sweetalert2";
import {
  FaArrowLeft, FaUsers, FaTruck, FaPlus, FaSearch, FaEdit, FaSyncAlt,
  FaTimes, FaSave, FaChevronLeft, FaChevronRight, FaIdCard, FaList,
} from "react-icons/fa";
import Spinner from "../../componets/Spinner.js";
import { serviceCliente } from "../../services/ServiceCliente";
import { serviceCiudad } from "../../services/ServiceCiudad";

const card = "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm";
const input = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100";
const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
const editBtn = "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-amber-600 hover:bg-slate-200 disabled:opacity-50";
const codigos = [
  ["04-RUC", "RUC"],
  ["05-CEDULA", "Cédula"],
  ["06-PASAPORTE", "Pasaporte"],
  ["07-CONSUMIDOR FINAL", "Consumidor final"],
  ["08-IDENT EXT", "Identificación del exterior"],
];
const texto = v => v == null ? "" : String(v);
const idIgual = (a, b) => a != null && b != null && texto(a) === texto(b);
const enteroVista = n => n == null ? "—" : Number(n).toLocaleString("es-EC");
const nombreCompleto = c => [c?.nombre, c?.apellido].filter(Boolean).join(" ");
const nombreCiudad = c => c?.ciudad?.nombre || "—";
const tipoIdent = c => codigos.find(([v]) => v.slice(0,2) === texto(c?.codigo).slice(0,2))?.[1] || texto(c?.codigo) || "—";

// Compatible también con el parámetro Base64 usado por Angular.
export function tipoDesdeRuta(valor) {
  if (valor === "1" || valor === "2") return valor;
  try {
    const tipo = atob(texto(valor)).charAt(0);
    return tipo === "2" ? "2" : "1";
  } catch { return "1"; }
}
function leerSesion() {
  try {
    const token = localStorage.getItem("token");
    const d = token ? jwtDecode(token) : null;
    if (!d || d.usuarioAgenciaid == null || d.usuarioId == null) return null;
    return { agenciaId:d.usuarioAgenciaid, usuarioId:d.usuarioId,
      agenciaNombre:texto(d.usuarioRazonSocial || d.usuarioNombreComercial) };
  } catch { return null; }
}
function lista(res) {
  const d = res?.data ?? res;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.rows)) return d.rows;
  throw new Error("Respuesta inesperada del servicio");
}
function registros(res, agencia, tipo) {
  return lista(res).filter(c => c && c.id != null &&
    (c.clienteagenciaId == null || idIgual(c.clienteagenciaId, agencia)) &&
    (c.tipo == null || texto(c.tipo) === tipo));
}
function totalRespuesta(res) {
  const t = (res?.data ?? res)?.total;
  if (t == null || texto(t).trim() === "" || !Number.isFinite(Number(t))) throw new Error("Total no disponible");
  return Number(t);
}
function errorTexto(e, fallback) {
  return e?.response?.status === 403 ? "No tienes permiso para realizar esta operación." : fallback;
}
export function formaCliente(c, tipo, agenciaId) {
  return {
    id:c?.id ?? 0, tipo,
    cedula:texto(c?.cedula), codigo:texto(c?.codigo), nombre:texto(c?.nombre),
    apellido:texto(c?.apellido), telefono:texto(c?.telefono), fijo:texto(c?.fijo),
    direccion:texto(c?.direccion), email:texto(c?.email),
    provincia:texto(c?.ciudad?.provincia?.id ?? c?.provincia?.id ?? c?.provinciaId ?? (typeof c?.provincia !== "object" ? c?.provincia : "")),
    ciudad:texto(c?.ciudad?.id ?? c?.ciudadId ?? (typeof c?.ciudad !== "object" ? c?.ciudad : "")),
    clienteagenciaId:agenciaId,
  };
}
// Reglas de identificación del componente original (sin validar dígitos verificadores).
export function validarIdentificacion(codigo, cedula) {
  const c = texto(cedula).trim();
  switch (texto(codigo).slice(0,2)) {
    case "04": return c.length === 13 && /^\d+$/.test(c);
    case "05": return c.length === 10 && /^\d+$/.test(c);
    case "06": case "08": return c.length > 0;
    case "07": return c === "9999999999999";
    default: return false;
  }
}
export function validarCliente(f, provincias, ciudades) {
  if (!validarIdentificacion(f.codigo, f.cedula)) return "Ingresa la identificación y el código correctos.";
  if (!f.nombre.trim() || !f.apellido.trim()) return "Ingresa los nombres y apellidos.";
  if (!f.telefono.trim()) return "Ingresa el teléfono.";
  if (!provincias.some(p => idIgual(p.id,f.provincia))) return "Selecciona una provincia válida.";
  if (!ciudades.some(c => idIgual(c.id,f.ciudad))) return "Selecciona una ciudad válida.";
  return "";
}
export function payloadCliente(f, provincias, ciudades, agencia, tipo) {
  // IDs reales de los catálogos, no los objetos completos ni texto de la opción.
  return { ...f, tipo, clienteagenciaId:agencia,
    cedula:f.cedula.trim(), nombre:f.nombre.trim().toUpperCase(), apellido:f.apellido.trim().toUpperCase(),
    telefono:f.telefono.trim(), fijo:f.fijo.trim(), direccion:f.direccion.trim(), email:f.email.trim(),
    provincia:provincias.find(p => idIgual(p.id,f.provincia))?.id,
    ciudad:ciudades.find(c => idIgual(c.id,f.ciudad))?.id };
}

// Invalida respuestas anteriores al cambiar una consulta o desmontar la pantalla.
function useConsulta(inicial) {
  const control = useRef({activo:false,version:0});
  const [estado,setEstado] = useState({datos:inicial,cargando:true,error:""});
  useEffect(() => {
    const c = control.current; c.activo = true;
    return () => { c.activo = false; c.version++; };
  }, []);
  const ejecutar = useCallback(async (fn,mensaje) => {
    const c = control.current, v = ++c.version;
    setEstado(e => ({...e,cargando:true,error:""}));
    try {
      const datos = await fn();
      if (!c.activo || c.version !== v) return;
      setEstado({datos,cargando:false,error:""});
    } catch(e) {
      if (c.activo && c.version === v) setEstado({datos:null,cargando:false,error:errorTexto(e,mensaje)});
    }
  }, []);
  return {...estado,ejecutar};
}
function Carga({mensaje="Cargando información..."}) {
  return <div className="flex min-h-[140px] items-center justify-center p-5" role="status"><Spinner size="lg" text={mensaje} /></div>;
}
function Campo({label,children,required,...props}) {
  return <label className="block min-w-0 space-y-1"><span className="text-xs font-semibold text-slate-600">{label}{required && <span className="ml-1 text-red-500">*</span>}</span>{children || <input className={input} required={required} {...props} />}</label>;
}
function Indicador({Icon,label,value}) {
  return <div className={card+" flex items-center gap-3 p-4"}><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-lg text-teal-700"><Icon /></div><div><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-900">{value}</p></div></div>;
}
function ErrorConsulta({mensaje,reintentar}) {
  return <div className="space-y-3 p-4"><p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{mensaje}</p><button type="button" className={btn} onClick={reintentar}><FaSyncAlt /> Reintentar</button></div>;
}

// Modal fijo, de ancho limitado y con desplazamiento propio en pantallas pequeñas.
function Modal({titulo,children,busy,onClose}) {
  const panel = useRef(null);
  const estado = useRef({busy,onClose}); estado.current = {busy,onClose};
  useEffect(() => {
    const nodo = panel.current, anterior = document.activeElement, scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden"; nodo?.focus();
    function teclado(e) {
      if (Swal.isVisible()) return;
      if (e.key === "Escape" && !estado.current.busy) estado.current.onClose();
      if (e.key === "Tab" && nodo) {
        const items = [...nodo.querySelectorAll("button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex='0']")];
        if (!items.length) return;
        const a = items[0], z = items[items.length-1];
        if (e.shiftKey && (document.activeElement === a || document.activeElement === nodo)) { e.preventDefault(); z.focus(); }
        if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    }
    document.addEventListener("keydown",teclado);
    return () => { document.removeEventListener("keydown",teclado); document.body.style.overflow = scroll; anterior?.focus?.(); };
  }, []);
  return createPortal(<div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 p-2 sm:p-6"><div ref={panel} role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl outline-none"><header className="flex items-center justify-between gap-3 bg-[#142234] px-4 py-3 text-white sm:px-5"><h2 className="font-bold">{titulo}</h2><button type="button" onClick={onClose} disabled={busy} aria-label="Cerrar" className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-50"><FaTimes /></button></header>{children}</div></div>,document.body);
}

function Editor({registro,tipo,sesion,provincias,cargandoProvincias,errorProvincias,recargarProvincias,clienteApi,ciudadApi,onClose,onSaved,onBusy}) {
  const etiqueta = tipo === "1" ? "cliente" : "proveedor";
  const [f,setF] = useState(() => formaCliente(registro,tipo,sesion.agenciaId));
  const [ciudades,setCiudades] = useState([]);
  const [cargandoCiudades,setCargandoCiudades] = useState(!!f.provincia);
  const [errorCiudades,setErrorCiudades] = useState("");
  const [reintento,setReintento] = useState(0);
  const [ocupado,setOcupado] = useState("");
  const [resultadoIncierto,setResultadoIncierto] = useState(false);
  const lock = useRef(false);
  const nuevo = idIgual(f.id,0);
  const provincia = f.provincia;
  // La ciudad seleccionada se conserva al editar, y se elige la primera al cambiar de provincia.
  useEffect(() => {
    let activo = true;
    setCiudades([]); setErrorCiudades("");
    if (!provincia) { setCargandoCiudades(false); return () => { activo = false; }; }
    setCargandoCiudades(true);
    (async () => {
      try {
        const datos = lista(await ciudadApi.verCiudadxProvincia(provincia)).filter(c => c && c.id != null);
        if (!activo) return;
        setCiudades(datos);
        setF(prev => ({...prev,ciudad:datos.some(c => idIgual(c.id,prev.ciudad)) ? prev.ciudad : texto(datos[0]?.id)}));
      } catch(e) {
        if (activo) setErrorCiudades(errorTexto(e,"No se pudieron cargar las ciudades."));
      } finally { if (activo) setCargandoCiudades(false); }
    })();
    return () => { activo = false; };
  }, [provincia,ciudadApi,reintento]);
  function cambiar(k,v) {
    setF(prev => ({...prev,[k]:v,...(k==="provincia" ? {ciudad:""} : {})}));
    if (k==="provincia") { setCiudades([]); setCargandoCiudades(!!v); setErrorCiudades(""); }
  }
  function iniciar(modo) {
    if (lock.current) return false;
    lock.current = true; setOcupado(modo); onBusy(true); return true;
  }
  function terminar() { lock.current = false; setOcupado(""); onBusy(false); }
  async function buscarIdentificacion() {
    const cedula = f.cedula.trim();
    if (!cedula) return Swal.fire("Identificación","Ingresa un número de identificación.","info");
    if (!iniciar("busqueda")) return;
    try {
      const encontrados = registros(await clienteApi.BuscarxCedula(cedula,sesion.agenciaId,tipo),sesion.agenciaId,tipo);
      if (!encontrados.length) { await Swal.fire("Sin coincidencias","Puedes continuar con el nuevo registro.","info"); return; }
      if (encontrados.length !== 1) { await Swal.fire("Identificación duplicada","Busca el registro desde el listado para seleccionar cuál editar.","warning"); return; }
      const r = await Swal.fire({icon:"question",title:"El registro ya existe",text:"¿Deseas cargar "+nombreCompleto(encontrados[0])+" para editar sus datos?",showCancelButton:true,confirmButtonText:"Editar registro",cancelButtonText:"Cancelar"});
      if (r.isConfirmed) {
        const forma = formaCliente(encontrados[0],tipo,sesion.agenciaId);
        setF(forma); setCiudades([]); setCargandoCiudades(!!forma.provincia); setReintento(n=>n+1);
      }
    } catch(e) { await Swal.fire("Error",errorTexto(e,"No se pudo consultar la identificación."),"error"); }
    finally { terminar(); }
  }
  async function guardar(e) {
    e.preventDefault();
    if (resultadoIncierto || cargandoCiudades || errorCiudades || cargandoProvincias || errorProvincias || lock.current) return;
    const error = validarCliente(f,provincias,ciudades);
    if (error) return Swal.fire("Revisa los datos",error,"warning");
    const p = payloadCliente(f,provincias,ciudades,sesion.agenciaId,tipo);
    if (!iniciar("guardado")) return;
    let guardado = false;
    try {
      if (nuevo) await clienteApi.Nuevo(p);
      else await clienteApi.Editar(p,p.id); // El Angular original envía el ID.
      guardado = true;
    } catch(e) {
      const status = e?.response?.status;
      const incierto = !status || status >= 500;
      if (incierto) setResultadoIncierto(true);
      const backendMensaje = e?.response?.data?.error;
      const mensaje = incierto ? "No se confirmó el guardado. Cierra y recarga el listado antes de volver a intentarlo para evitar duplicados." :
        (status === 400 || status === 409 || status === 422) && typeof backendMensaje === "string" ? backendMensaje :
        errorTexto(e,"No se pudo guardar el registro. Revisa los datos.");
      await Swal.fire("No se pudo confirmar",mensaje,"warning");
    } finally { terminar(); }
    if (guardado) { onSaved(); await Swal.fire({icon:"success",title:nuevo?"Registro creado":"Registro actualizado",timer:1500,showConfirmButton:false}); }
  }
  const busy = !!ocupado;
  const codigoExtra = f.codigo && !codigos.some(([v]) => v===f.codigo);
  return <Modal titulo={(nuevo?"Nuevo ":"Editar ")+etiqueta} onClose={onClose} busy={busy}>
    <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
        {resultadoIncierto && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Cierra el formulario y recarga la lista para verificar el último guardado.</p>}
        <fieldset disabled={busy||resultadoIncierto} className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-sm font-bold text-slate-800"><FaIdCard className="text-teal-700" /> Identificación y contacto</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Tipo de identificación" required><select className={input} required value={f.codigo} onChange={e=>cambiar("codigo",e.target.value)}><option value="">Seleccione</option>{codigos.map(([v,l])=><option key={v} value={v}>{v.slice(0,2)} - {l}</option>)}{codigoExtra&&<option value={f.codigo}>{f.codigo}</option>}</select></Campo>
            <Campo label="Identificación" required><div className="flex gap-2"><input className={input} required value={f.cedula} onChange={e=>cambiar("cedula",e.target.value)} />{nuevo&&<button type="button" title="Buscar identificación existente" aria-label="Buscar identificación existente" className={btn} onClick={buscarIdentificacion}><FaSearch /></button>}</div></Campo>
            <Campo label="Nombres / razón social" required value={f.nombre} onChange={e=>cambiar("nombre",e.target.value)}/>
            <Campo label="Apellidos" required value={f.apellido} onChange={e=>cambiar("apellido",e.target.value)}/>
            <Campo label="Teléfono" required type="tel" value={f.telefono} onChange={e=>cambiar("telefono",e.target.value)}/>
            <Campo label="Teléfono fijo" type="tel" value={f.fijo} onChange={e=>cambiar("fijo",e.target.value)}/>
            <div className="sm:col-span-2"><Campo label="Correo electrónico" type="email" value={f.email} onChange={e=>cambiar("email",e.target.value)}/></div>
          </div>
          <div className="border-b border-slate-200 pb-2 text-sm font-bold text-slate-800">Ubicación</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Provincia" required><select required className={input} disabled={cargandoProvincias||!!errorProvincias} value={f.provincia} onChange={e=>cambiar("provincia",e.target.value)}><option value="">{cargandoProvincias?"Cargando...":"Seleccione"}</option>{provincias.map(p=><option key={p.id} value={texto(p.id)}>{p.nombre}</option>)}</select></Campo>
            <Campo label="Ciudad" required><select required className={input} disabled={!f.provincia||cargandoCiudades||!!errorCiudades} value={f.ciudad} onChange={e=>cambiar("ciudad",e.target.value)}><option value="">{cargandoCiudades?"Cargando...":"Seleccione"}</option>{ciudades.map(c=><option key={c.id} value={texto(c.id)}>{c.nombre}</option>)}</select></Campo>
            {errorProvincias&&<div className="sm:col-span-2"><ErrorConsulta mensaje={errorProvincias} reintentar={recargarProvincias}/></div>}
            {errorCiudades&&<div className="sm:col-span-2"><ErrorConsulta mensaje={errorCiudades} reintentar={()=>setReintento(n=>n+1)}/></div>}
            <div className="sm:col-span-2"><Campo label="Dirección"><textarea className={input} rows={2} value={f.direccion} onChange={e=>cambiar("direccion",e.target.value)}/></Campo></div>
          </div>
        </fieldset>
        {busy&&<Carga mensaje={ocupado==="guardado"?"Guardando registro...":"Consultando identificación..."}/>}
      </div>
      <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 p-3 sm:p-4"><button type="button" disabled={busy} className={btn} onClick={onClose}>Cancelar</button><button type="submit" className={primary} disabled={busy||resultadoIncierto||cargandoProvincias||!!errorProvincias||cargandoCiudades||!!errorCiudades||!ciudades.length}><FaSave /> {nuevo?"Guardar":"Actualizar"}</button></footer>
    </form>
  </Modal>;
}

function PanelRegistros({tipo,sesion,clienteApi,ciudadApi,busy,onBusy}) {
  const singular = tipo==="1"?"cliente":"proveedor", plural = tipo==="1"?"Clientes":"Proveedores";
  const [textoBusqueda,setTextoBusqueda] = useState("");
  const [modo,setModo] = useState("nombre");
  const [consulta,setConsulta] = useState({modo:"todos",texto:""});
  const [pagina,setPagina] = useState(1);
  const [porPagina,setPorPagina] = useState(20);
  const [editor,setEditor] = useState(null);
  const {datos:filas,cargando,error,ejecutar} = useConsulta([]);
  const {datos:total,cargando:cargandoTotal,error:errorTotal,ejecutar:ejecutarTotal} = useConsulta(null);
  const {datos:provincias,cargando:cargandoProvincias,error:errorProvincias,ejecutar:ejecutarProvincias} = useConsulta([]);
  const agencia = sesion.agenciaId;
  const consultar = useCallback(q => ejecutar(async () => {
    const res = q.modo==="todos" ? await clienteApi.listarUsuariosxAgencia(agencia,tipo) :
      q.modo==="cedula" ? await clienteApi.BuscarxCedula(q.texto,agencia,tipo) :
        await clienteApi.BuscarxnombreApellido(q.texto.toUpperCase(),agencia,tipo);
    return registros(res,agencia,tipo);
  },"No se pudo consultar el listado."),[ejecutar,clienteApi,agencia,tipo]);
  const consultarTotal = useCallback(()=>ejecutarTotal(async()=>totalRespuesta(await clienteApi.TotaldeClientesxagencia(agencia,tipo)),"No se pudo consultar el total."),[ejecutarTotal,clienteApi,agencia,tipo]);
  const cargarProvincias = useCallback(()=>ejecutarProvincias(async()=>lista(await ciudadApi.listarProvincias()).filter(p=>p&&p.id!=null),"No se pudieron cargar las provincias."),[ejecutarProvincias,ciudadApi]);
  useEffect(()=>{consultar(consulta);},[consultar,consulta]);
  useEffect(()=>{consultarTotal();cargarProvincias();},[consultarTotal,cargarProvincias]);
  const registrosLista = filas || [];
  const pags = Math.max(1,Math.ceil(registrosLista.length/porPagina));
  const pag = Math.min(pagina,pags);
  const visibles = registrosLista.slice((pag-1)*porPagina,pag*porPagina);
  function buscar(e) {
    e.preventDefault();
    const t = textoBusqueda.trim();
    if (!t || (modo==="nombre"&&t.length<2)) return Swal.fire("Buscar","Ingresa "+(modo==="nombre"?"al menos dos caracteres.":"una identificación."),"info");
    setPagina(1); setConsulta({modo,texto:t});
  }
  function todos(){setTextoBusqueda("");setPagina(1);setConsulta({modo:"todos",texto:""});}
  function recargar(){setConsulta(q=>({...q}));consultarTotal();}
  function cerrar(){if(!busy)setEditor(null);}
  function guardado(){setEditor(null);recargar();}
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold text-slate-900">{plural}</h2><p className="text-sm text-slate-500">{sesion.agenciaNombre||"Registros de tu agencia"}</p></div><div className="flex flex-wrap gap-2"><button type="button" className={btn} onClick={recargar} disabled={busy||cargando}><FaSyncAlt /> Recargar</button><button type="button" className={primary} onClick={()=>setEditor({registro:null})} disabled={busy}><FaPlus /> Nuevo {singular}</button></div></div>
    <div className="grid gap-3 sm:grid-cols-2"><Indicador Icon={tipo==="1"?FaUsers:FaTruck} label={"Total de "+plural.toLowerCase()} value={cargandoTotal?"…":errorTotal?"—":enteroVista(total)}/><Indicador Icon={FaList} label="Registros de la consulta" value={cargando?"…":error?"—":enteroVista(registrosLista.length)}/></div>
    {errorTotal&&<div className="flex flex-wrap items-center gap-2 text-sm text-amber-800"><span>{errorTotal}</span><button type="button" className={btn} onClick={consultarTotal}><FaSyncAlt /> Reintentar</button></div>}
    <section className={card}>
      <form onSubmit={buscar} className="grid gap-3 border-b border-slate-200 p-3 sm:p-4 md:grid-cols-[190px_minmax(0,1fr)_auto_auto] md:items-end">
        <Campo label="Buscar por"><select className={input} value={modo} onChange={e=>setModo(e.target.value)}><option value="nombre">Nombre o apellido</option><option value="cedula">Identificación</option></select></Campo>
        <Campo label={modo==="nombre"?"Nombre o apellido":"Cédula, RUC o pasaporte"} placeholder={modo==="nombre"?"Escribe para buscar...":"Número de identificación"} value={textoBusqueda} onChange={e=>setTextoBusqueda(e.target.value)}/>
        <button type="submit" className={primary} disabled={busy||cargando}><FaSearch /> Buscar</button><button type="button" className={btn} onClick={todos} disabled={busy||cargando}><FaList /> Ver todos</button>
      </form>
      {cargando?<Carga/>:error?<ErrorConsulta mensaje={error} reintentar={()=>consultar(consulta)}/>:registrosLista.length===0?
        <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 p-6 text-center"><FaUsers className="text-3xl text-slate-300"/><p className="font-bold text-slate-700">No existen registros</p><p className="text-sm text-slate-500">Prueba otra búsqueda o crea un nuevo {singular}.</p></div>:
        <>
          <div className="hidden overflow-x-auto lg:block"><table className="w-full text-left text-sm"><thead className="bg-slate-100 text-xs uppercase text-slate-600"><tr>{["Identificación","Nombre / razón social","Teléfono","Correo electrónico","Ciudad","Acciones"].map(t=><th className="px-4 py-3" key={t}>{t}</th>)}</tr></thead><tbody>{visibles.map(c=><tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50"><td className="whitespace-nowrap px-4 py-3"><p className="font-semibold">{c.cedula}</p><p className="text-xs text-slate-500">{tipoIdent(c)}</p></td><td className="min-w-[180px] px-4 py-3"><p className="font-semibold">{nombreCompleto(c)||"—"}</p>{c.direccion&&<p className="text-xs text-slate-500">{c.direccion}</p>}</td><td className="px-4 py-3">{c.telefono||"—"}</td><td className="max-w-[250px] break-all px-4 py-3">{c.email||"—"}</td><td className="px-4 py-3">{nombreCiudad(c)}</td><td className="px-4 py-3"><button type="button" title={"Editar "+singular} aria-label={"Editar "+nombreCompleto(c)} className={editBtn} disabled={busy} onClick={()=>setEditor({registro:c})}><FaEdit/></button></td></tr>)}</tbody></table></div>
          <div className="divide-y divide-slate-200 lg:hidden">{visibles.map(c=><article className="flex min-w-0 items-start gap-3 p-4" key={c.id}><div className="min-w-0 flex-1 space-y-1"><p className="break-words font-bold">{nombreCompleto(c)||"—"}</p><p className="text-xs text-slate-500">{tipoIdent(c)} · {c.cedula}</p><p className="break-all text-sm">{c.telefono||"—"} {c.email&&" · "+c.email}</p><p className="break-words text-xs text-slate-500">{nombreCiudad(c)} {c.direccion&&" · "+c.direccion}</p></div><button type="button" className={editBtn} disabled={busy} aria-label={"Editar "+nombreCompleto(c)} onClick={()=>setEditor({registro:c})}><FaEdit/></button></article>)}</div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-3 text-xs text-slate-600 sm:p-4"><span>Mostrando {(pag-1)*porPagina+1}–{Math.min(pag*porPagina,registrosLista.length)} de {registrosLista.length}</span><div className="flex items-center gap-2"><select aria-label="Registros por página" className="rounded-lg border border-slate-300 bg-white p-2" value={porPagina} onChange={e=>{setPorPagina(Number(e.target.value));setPagina(1);}}>{[10,20,50].map(n=><option key={n} value={n}>{n} / página</option>)}</select><button type="button" className={btn} disabled={pag<=1} onClick={()=>setPagina(pag-1)} aria-label="Página anterior"><FaChevronLeft/></button><span>{pag} / {pags}</span><button type="button" className={btn} disabled={pag>=pags} onClick={()=>setPagina(pag+1)} aria-label="Página siguiente"><FaChevronRight/></button></div></footer>
        </>}
    </section>
    {editor&&<Editor registro={editor.registro} tipo={tipo} sesion={sesion} provincias={provincias||[]} cargandoProvincias={cargandoProvincias} errorProvincias={errorProvincias} recargarProvincias={cargarProvincias} clienteApi={clienteApi} ciudadApi={ciudadApi} onClose={cerrar} onSaved={guardado} onBusy={onBusy}/>}
  </>;
}

export default function Clientes({clienteApi=serviceCliente,ciudadApi=serviceCiudad}={}) {
  const navigate = useNavigate();
  const {tipo:tipoRuta} = useParams();
  const [sesion] = useState(leerSesion);
  const [tipo,setTipo] = useState(()=>tipoDesdeRuta(tipoRuta));
  const [busy,setBusy] = useState(false);
  useEffect(()=>{setTipo(tipoDesdeRuta(tipoRuta));},[tipoRuta]);
  if(!sesion) return <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4"><div className={card+" space-y-3 p-6 text-center"}><h2 className="font-bold">Sesión no disponible</h2><button type="button" onClick={()=>navigate("/login")} className={primary}>Iniciar sesión</button></div></div>;
  return <div className="min-h-screen min-w-0 bg-slate-100 text-slate-800">
    <nav className="flex flex-wrap items-center justify-between gap-3 bg-[#142234] px-4 py-4 text-white sm:px-6"><h1 className="flex items-center gap-2 text-sm font-bold uppercase"><FaUsers/> Módulo de clientes y proveedores</h1><button type="button" disabled={busy} onClick={()=>navigate("/dashboard")} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20 disabled:opacity-50"><FaArrowLeft/> Menú principal</button></nav>
    <main className="mx-auto max-w-[1700px] space-y-4 p-3 sm:p-5">
      <div className={card+" grid grid-cols-2 gap-2 p-2 sm:flex"} aria-label="Tipo de registro">{[["1","Clientes",FaUsers],["2","Proveedores",FaTruck]].map(([id,label,Icon])=><button key={id} type="button" aria-pressed={tipo===id} disabled={busy} onClick={()=>setTipo(id)} className={"flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50 "+(tipo===id?"bg-[#142234] text-white":"text-slate-700 hover:bg-slate-100")}><Icon/>{label}</button>)}</div>
      <PanelRegistros key={sesion.agenciaId+"-"+tipo} tipo={tipo} sesion={sesion} clienteApi={clienteApi} ciudadApi={ciudadApi} busy={busy} onBusy={setBusy}/>
    </main>
  </div>;
}
