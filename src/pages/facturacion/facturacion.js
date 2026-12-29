// =====================================================================
// QSoft | MÓDULO DE FACTURACIÓN ELECTRÓNICA | DISEÑO PANORÁMICO 3
// =====================================================================
// ARCHIVO: src/pages/facturacion/facturacion.js
// Este archivo reúne la autenticación, la lógica de facturación y la vista.
// El backend se consume mediante serviciosFacturacion, que reutiliza Axios.
// Los importes y las reglas de redondeo se calculan en calculosFactura.js.
// ÍNDICE: 1. Importaciones | 2. Estilos y formatos | 3. Componentes auxiliares
// 4. Estados y carga inicial | 5. Clientes | 6. Productos y catálogo
// 7. Órdenes | 8. Pago y envío | 9. Interfaz y modales | 10. JWT y navegación
// =====================================================================
// 1. IMPORTACIONES
// React: useState almacena datos; useEffect realiza cargas y limpieza;
// useMemo calcula valores derivados, useRef conserva referencias sin renderizar
// y useId genera identificadores para asociar etiquetas con campos.
import React, { useEffect, useMemo, useRef, useState, useId } from "react";
// createPortal permite mostrar modales y el Spinner directamente en document.body.
import { createPortal } from "react-dom";
// jwtDecode lee el contenido del token; no valida su firma ni reemplaza la autenticación del backend.
import { jwtDecode } from "jwt-decode";
// useNavigate permite regresar al menú principal mediante React Router.
import { useNavigate } from "react-router-dom";
// Objeto que agrupa los servicios de agencia, cliente, producto, factura, ciudad, orden y categoría.
import serviciosFacturacion from "../../services/serviciosFacturacion";
// SweetAlert2 se utiliza para confirmaciones, errores y notificaciones.
import Swal from "sweetalert2";
// Spinner propio del proyecto para indicar que existe una consulta o envío pendiente.
import Spinner from "../../componets/Spinner.js";
// Iconos utilizados en botones, tablas, formularios y ventanas.

import {
  FaFileInvoiceDollar, FaUser, FaUserPlus, FaUsers, FaSearch,
  FaBoxOpen, FaClipboardList, FaInfoCircle, FaEdit, FaSave,
  FaCalculator, FaPlus, FaTrashAlt, FaTimes, FaListAlt,
  FaCashRegister, FaCheck, FaSyncAlt, FaBuilding, FaShoppingCart,
  FaReceipt, FaSpinner, FaArrowLeft
} from "react-icons/fa";
// Importa las funciones de cálculo compartidas: IVA, cantidades, importes y detalle de factura.
import {
  TARIFAS, numeroValido, dinero, precioUnitario, calculaprecioSinimpuestos,
  llenarDetalle, calculosdetallefactura
} from "./calculosFactura.js";

// QSoft | Diseño panorámico 3 | React + JavaScript + Tailwind CSS.
// Este archivo es autocontenido: no importa FacturacionModulo.jsx.
// Conserva los servicios, el JWT, el Spinner y los cálculos existentes.

// =====================================================================
// 2. ESTILOS REUTILIZABLES, CONSTANTES Y FUNCIONES DE FORMATO
// Estas cadenas agrupan clases Tailwind para no repetirlas en cada control.
// input: campos de texto, números y listas desplegables, con foco y estado deshabilitado.
const input = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100";
// btn: botón secundario, fondo blanco y borde gris.
const btn = "inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50";
// primary: acción principal, con fondo verde petróleo.
const primary = "inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";
// editarDetalle: botón de edición; el color gris y el icono amarillo se definen en el CSS inferior.
const editarDetalle = "qsoft-editar inline-flex shrink-0 items-center justify-center rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";

// Regla explícita para la estructura panorámica, independiente de las
// clases arbitrarias de Tailwind. En escritorio mantiene detalle + resumen.
const ESTILOS_FACTURACION = `
  /* Fondo general de esta pantalla. */
  .qsoft-area { background: #f5f7f9; min-height: 100%; }
  /* Barra única: título de factura, estado SRI, ambiente y navegación. */
  .qsoft-nav {
    background: #142234;
    color: #f8fafc;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 20px;
    min-width: 0;
  }
  .qsoft-nav-titulo { display:flex; align-items:center; gap:10px; flex:1 1 auto; min-width:0; }
  .qsoft-nav-acciones { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:8px; min-width:0; }
  .qsoft-nav-control {
    display:inline-flex; align-items:center; justify-content:center; gap:8px;
    min-height:40px; padding:8px 12px; border-radius:7px;
    color:#f8fafc; background:#233449; border:1px solid #3c5067;
    font-size:13px; font-weight:600;
  }
  .qsoft-nav-control:hover { background:#30465c; }
  .qsoft-nav-control:disabled { opacity:.5; cursor:not-allowed; }
  .qsoft-nav-control:has(input:disabled) { opacity:.6; cursor:not-allowed; }
  /* Tarjetas de Emisor y Cliente: en una sola columna en pantallas pequeñas. */
  .qsoft-datos-superiores {display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:stretch;min-width:0;}
  .qsoft-emisor, .qsoft-cliente {
    min-width:0; min-height:0; border:1px solid #dce3e8; border-radius:12px;
    background:#fff; padding:13px 16px; box-shadow:0 1px 3px rgb(15 23 42 / 4%);
  }
  .qsoft-emisor-datos {display:grid;grid-template-columns:minmax(72px,auto) minmax(0,1fr);column-gap:12px;row-gap:7px;align-items:start;font-size:13px;}
  .qsoft-emisor-datos dt {color:#64748b;}
  .qsoft-emisor-datos dd {color:#1e293b;font-weight:600;margin:0;min-width:0;overflow-wrap:anywhere;}
  .qsoft-cliente-campos {display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;}
  .qsoft-cliente-acciones {display:flex;flex-wrap:wrap;align-items:center;gap:8px;}
  .qsoft-cliente input:disabled {background:#eef2f6;color:#334155;}
  .qsoft-link-control {display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:5px 8px;min-height:34px;color:#0f766e;font-size:13px;font-weight:600;border-radius:6px;}
  .qsoft-link-control:hover {background:#e7f4f1;}
  .qsoft-link-control:disabled {opacity:.5;cursor:not-allowed;}
  @media (min-width:560px) {
    .qsoft-cliente-campos {grid-template-columns:repeat(2,minmax(0,1fr));}
  }
  /* Como en el diseño 3: emisor compacto a la izquierda y cliente a la derecha. */
  @media (min-width:700px) {
    .qsoft-datos-superiores {grid-template-columns:minmax(0,clamp(250px,37%,480px)) minmax(0,1fr);}
    .qsoft-cliente input,.qsoft-cliente-acciones button {min-height:36px;}
    .qsoft-cliente .qsoft-campo-accion {min-height:36px;padding:6px 9px;}
  }
  @media (max-width:699px) {
    .qsoft-nav {padding:12px;gap:10px;}
    .qsoft-nav-titulo {flex-basis:100%;}
    .qsoft-nav-acciones {justify-content:flex-start;width:100%;}
  }
  /* Distribución base: una sola columna en celulares; el resumen queda debajo del detalle. */
  .qsoft-distribucion {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
    gap: 14px;
    min-width: 0;
  }
  /* Panel de detalle: gris claro, bordes redondeados y altura mínima. */
  .qsoft-detalle {
    min-width: 0;
    min-height: 300px;
    background: #f0f2f4;
    border: 1px solid #dde2e7;
    border-radius: 12px;
    padding: 14px;
  }
  /* Tabla del detalle: cabecera gris, filas alternadas y resaltado al pasar el puntero. */
  .qsoft-tabla-detalle { background: #f8f9fa; border-radius: 8px; }
  .qsoft-tabla-detalle thead { background: #e2e6ea; color: #334155; }
  .qsoft-tabla-detalle tbody tr { background: #f8f9fa; }
  .qsoft-tabla-detalle tbody tr:nth-child(even) { background: #edf0f2; }
  .qsoft-tabla-detalle tbody tr:hover { background: #e8ecef; }
  /* EDICIÓN: fondo gris medio e icono amarillo. Tamaño cómodo para una pantalla táctil. */
  .qsoft-editar {
    background: #626b76; color: #fde047;
    width: 42px; height: 42px;
    border: 0;
  }
  .qsoft-editar:hover { background: #47515d; color: #fef08a; }
  /* Tarjeta blanca del resumen de factura. */
  .qsoft-resumen {
    min-width: 0; overflow: hidden;
    border: 1px solid #dce3e8;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 1px 4px rgb(15 23 42 / 6%);
  }
  /* Encabezado azul oscuro del resumen. */
  .qsoft-resumen-titulo {
    padding: 13px 16px;
    color: #fff;
    background: #142234;
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 700;
  }
  /* Recuadro destacado del total final. */
  .qsoft-total { background: #e7f4f1; border: 1px solid #cee8e3; }
  /* Catálogo: modal amplio, centrado y con márgenes; la página sigue visible detrás. */
  .qsoft-catalogo-ventana {
    position:fixed; inset:0; z-index:50; display:flex; align-items:center; justify-content:center;
    padding:12px; background:rgb(15 23 42 / 58%); overflow:hidden;
  }
  .qsoft-catalogo-contenido {
    display:flex; flex-direction:column; width:min(92vw,1320px); max-width:100%;
    height:84vh; height:84dvh; max-height:100%; min-height:0; min-width:0;
    overflow:hidden; border-radius:14px; background:#f8fafc;
    box-shadow:0 20px 70px rgb(15 23 42 / 32%);
  }
  /* En teléfonos conserva un pequeño margen y adapta la altura al viewport real. */
  @media (max-width:639px) {
    .qsoft-catalogo-ventana {padding:8px;}
    .qsoft-catalogo-contenido {width:96vw;height:90vh;height:90dvh;border-radius:10px;}
  }
  /* Desde 900 px, detalle ancho a la izquierda y resumen de 245–330 px a la derecha. */
  @media (min-width: 900px) {
    .qsoft-distribucion {
      grid-template-columns: minmax(0, 1fr) clamp(245px, 24%, 330px);
    }
    .qsoft-resumen { position: sticky; top: 12px; }
  }
  /* Desde 1024 px, compacta iconos de edición y espaciado de celdas. */
  @media (min-width: 1024px) {
    .qsoft-editar { width: 32px; height: 32px; }
    .qsoft-tabla-detalle td, .qsoft-tabla-detalle th { padding-left: 8px; padding-right: 8px; }
  }
`;
// Nombres de métodos y tipos de cobro tal como los devuelve el backend.
const credit = "PAGO A CRÉDITO", cash = "PAGO DE CONTADO", none = "1. NINGUNO", efectivo = "2. EFECTIVO";
// Tipos de cobro que requieren un número de referencia o comprobante.
const referencias = ["3. TARJETA DE CRÉDITO", "4. TARJETA DE DÉBITO", "5. CHEQUE", "6. TRANSFERENCIA BANCARIA"];
// Formatea un importe en dólares (es-EC); dec define cuántos decimales se muestran.
const moneda = (n, dec = 2) => new Intl.NumberFormat("es-EC", {style:"currency", currency:"USD", minimumFractionDigits:dec, maximumFractionDigits:dec}).format(Number(n) || 0);
// Construye el nombre del cliente omitiendo los campos vacíos.
const nombre = c => [c?.nombre, c?.apellido].filter(Boolean).join(" ");
// Extrae un mensaje legible de Axios o de una excepción para mostrarlo en SweetAlert2.
const errorMsg = e => e?.response?.data?.mensaje || e?.response?.data?.message || e?.error?.mensaje || e?.message || "Ocurrió un problema.";
// Crea un formulario de cliente vacío, asociado a la agencia actual. id=0 identifica un registro nuevo.
const clienteVacio = id => ({id:0,tipo:"1",cedula:"",codigo:"",nombre:"",apellido:"",telefono:"",referencia:"",fijo:"",direccion:"",email:"",provincia:"",ciudad:"",clienteagenciaId:id ?? null});
// Inicializa la selección de forma SRI, método, tipo de pago y referencia.
const pagoVacio = () => ({sri:"",metodo:"",tipo:"",referencia:""});

// =====================================================================
// 3. COMPONENTES AUXILIARES DE INTERFAZ
// =====================================================================
// Icono: centraliza tamaño y estilos de React Icons. Es decorativo y no recibe el foco del teclado.
function Icono({ icono: Icon, className = "", size = 15 }) {
  return <Icon aria-hidden="true" focusable="false" size={size} className={`shrink-0 ${className}`}/>;
}

// Campo: genera una etiqueta y su input, select o contenido personalizado.
function Campo({ etiqueta, children, ...props }) {
  // useId crea un identificador único por instancia y evita IDs duplicados.
  const id = useId();
  // Si el hijo es un input o select directo, se le incorpora el identificador automáticamente.
  const directo = React.isValidElement(children) &&
    (children.type === "select" || children.type === "input");
  return <div className="min-w-0">
    <label htmlFor={directo || !children ? id : undefined} className="mb-1 block text-xs font-semibold text-slate-600">{etiqueta}</label>
    {directo ? React.cloneElement(children, {id}) : children || <input id={id} aria-label={etiqueta} className={input} {...props}/>}
  </div>;
}
// Modal reutilizable: titulo, cerrar, children y ancho controlan su contenido y presentación.
// bloqueado impide operaciones durante consultas; catalogoGrande activa un modal amplio y centrado.
// pie permite incluir acciones o totales fijos al final.
function Modal({titulo, cerrar, children, ancho="max-w-3xl", bloqueado=false, catalogoGrande=false, pie=null}) {
  // Referencias al botón de cierre y al contenedor; se usan para administrar el foco.
  const closeRef = useRef(null);
  const dialogRef = useRef(null);
  // Al abrir el modal bloquea el desplazamiento de la página de fondo y recuerda el foco anterior.
  useEffect(() => {
    const previo = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    // Al desmontar el modal restaura el desplazamiento y devuelve el foco al elemento previo.
    return () => {
      document.body.style.overflow = overflow;
      if (previo?.isConnected) previo.focus();
    };
  }, []);
  // Manejo de accesibilidad por teclado: Escape cierra si está permitido y Tab permanece dentro del modal.
  function teclado(e) {
    if(e.key === "Escape" && !bloqueado) {e.stopPropagation();cerrar();}
    if(e.key === "Tab") {
      // Obtiene solamente controles visibles y habilitados, para recorrerlos con Tab.
      const elementos = Array.from(dialogRef.current?.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
      ) || []).filter(el => !el.matches(":disabled") && el.getClientRects().length > 0);
      if(!elementos.length)return;
      const primero=elementos[0], ultimo=elementos[elementos.length-1];
      if(e.shiftKey && document.activeElement===primero){e.preventDefault();ultimo.focus();}
      else if(!e.shiftKey && document.activeElement===ultimo){e.preventDefault();primero.focus();}
    }
  }
  // Monta el diálogo fuera de la jerarquía visual del formulario principal mediante createPortal.
  return createPortal(
    <div className={catalogoGrande?"qsoft-catalogo-ventana":"fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-slate-950/55 sm:items-center sm:p-3"} onKeyDown={teclado}>
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-label={titulo}
        className={catalogoGrande?"qsoft-catalogo-contenido":`flex max-h-screen max-h-[100dvh] w-full min-w-0 ${ancho} flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[92vh] sm:max-h-[92dvh] sm:rounded-2xl`}>
        <header className={`flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 sm:px-5 sm:py-4 ${catalogoGrande?"border-slate-700 bg-[#142234] text-white":"border-slate-200 bg-white text-slate-900"}`}>
          <h2 className="flex min-w-0 items-center gap-2 break-words text-base font-bold sm:text-lg">{catalogoGrande&&<Icono icono={FaBoxOpen} size={20}/>} {titulo}</h2>
          <button ref={closeRef} type="button" disabled={bloqueado} onClick={cerrar} className={btn+" shrink-0"} aria-label={catalogoGrande?"Cerrar catálogo":"Cerrar"}><Icono icono={FaTimes}/>{catalogoGrande&&<span className="hidden sm:inline">Cerrar catálogo</span>}</button>
        </header>
        <div className={catalogoGrande?"min-h-0 min-w-0 flex-1 overflow-hidden":"min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-5"}>
          <fieldset disabled={bloqueado} className={catalogoGrande?"h-full min-h-0 min-w-0 border-0 p-0":"min-w-0"}>{children}</fieldset>
        </div>
        {pie&&<footer className="shrink-0 border-t border-slate-200 bg-white px-3 py-3 sm:px-5">{pie}</footer>}
      </section>
    </div>, document.body
  );
}
// Bajo 1024px cada fila se muestra como tarjeta con sus etiquetas.
// En escritorio se conserva la tabla con scroll horizontal interno si es necesario.
// Tabla: recibe cabeceras y filas JSX; transforma las filas en tarjetas en resoluciones pequeñas.
function Tabla({cabeceras, children, detalle=false}) {
  // Asocia cada celda con su cabecera, y hace que las descripciones y acciones ocupen todo el ancho móvil.
  const filas = React.Children.map(children, fila => {
    if (!React.isValidElement(fila) || fila.type !== "tr") return fila;
    const celdas = React.Children.toArray(fila.props.children);
    return React.cloneElement(fila, {
      className: `grid grid-cols-2 gap-x-3 gap-y-1 rounded-xl border border-slate-200 ${detalle?"bg-gray-50":"bg-white"} p-3 lg:table-row lg:rounded-none lg:border-0 lg:p-0 ${fila.props.className || ""}`,
    }, celdas.map((celda,i) => React.isValidElement(celda) && celda.type === TD
      ? React.cloneElement(celda, {etiqueta:cabeceras[i], anchoCompleto: i===cabeceras.length-1 || /descripci[oó]n|cliente|producto/i.test(cabeceras[i])})
      : celda));
  });
  return <div className={`min-w-0 max-w-full overflow-x-auto lg:rounded-lg lg:border lg:border-slate-200 ${detalle?"qsoft-tabla-detalle":""}`}>
    <table className="block w-full border-collapse text-left text-sm lg:table lg:min-w-max">
      <thead className={`hidden text-xs uppercase tracking-wide text-slate-700 lg:table-header-group ${detalle?"bg-slate-200":"bg-slate-100"}`}><tr>{cabeceras.map(c => <th className="px-3 py-3" key={c}>{c}</th>)}</tr></thead>
      <tbody className="block space-y-2 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-slate-100">{filas}</tbody>
    </table>
  </div>;
}
// TD: celda reutilizable; muestra la etiqueta en móviles y se comporta como celda normal en escritorio.
const TD = ({children, className="", etiqueta, anchoCompleto=false}) =>
  <td className={`block min-w-0 break-words py-1 lg:table-cell lg:px-3 lg:py-2 ${anchoCompleto?"col-span-2":""} ${className}`}>
    {etiqueta&&<span className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 lg:hidden">{etiqueta}</span>}
    {children}
  </td>;
// Vacio: muestra un mensaje cuando una tabla no contiene registros.
function Vacio({cols, texto="No hay registros."}) {
  return <tr className="block lg:table-row"><td colSpan={cols} className="block rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 lg:table-cell lg:rounded-none lg:border-0">{texto}</td></tr>;
}

// =====================================================================
// 4. COMPONENTE DE FACTURACIÓN: ESTADOS, CONSULTAS Y CÁLCULOS
// =====================================================================
// Objeto vacío estable para evitar crear una nueva referencia de servicios en cada render.
const SERVICIOS_VACIOS = Object.freeze({});
// FacturacionModulo concentra la vista y su estado.
// usuario: identidad y agencia del JWT; servicios: objetos de API; onVolverMenu: navegación del padre.
// limiteConsumidorFinal es un parámetro existente de la aplicación, no una afirmación normativa.
function FacturacionModulo({usuario, servicios = SERVICIOS_VACIOS, limiteConsumidorFinal = 50, onVolverMenu}) {
  // Identificador de agencia utilizado para todas las operaciones que requieren la sucursal.
  const agenciaId = usuario?.agencia?.id;
  // Datos completos del emisor, obtenidos mediante el servicio de agencias.
  const [agenciaInfo, setAgencia] = useState(null);
  // Estado inicial de la factura recibido desde el backend.
  const [estadoFactura, setEstadoFactura] = useState(null);
  // true selecciona emisión electrónica; false selecciona registro sin SRI.
  const [facturaSri, setFacturaSri] = useState(true);
  // Nombre de la ventana abierta; una cadena vacía significa que no hay modal.
  const [modal, setModal] = useState("");
  // Indicador de la carga inicial de agencia, estados, provincias y formas de cobro.
  const [cargandoInicial, setCargandoInicial] = useState(agenciaId != null);
  // Control de confirmaciones SweetAlert2 y cola de avisos que lleguen mientras una confirmación está abierta.
  const [confirmando, setConfirmando] = useState(false);
  const confirmacionRef = useRef(false);
  const avisosPendientes = useRef([]);
  // Mapa de consultas en curso por clave; permite activar Spinner y deshabilitar temporalmente controles.
  const [ocupados, setOcupados] = useState({});
  // Estado de los datos del cliente seleccionado: identificación, objeto, correo y modo de edición.
  const [cedula, setCedula] = useState("");
  const [cliente, setCliente] = useState(null);
  const [email, setEmail] = useState("");
  const [editarEmail, setEditarEmail] = useState(false);
  // Referencia opcional de la factura.
  const [referencia, setReferencia] = useState("");
  // Código y cantidad de producto introducidos directamente en la factura.
  const [codigo, setCodigo] = useState("");
  const [cantidad, setCantidad] = useState("1");
  // Estado del detalle para renderizar; detalleRef conserva la versión actual para operaciones consecutivas.
  const [detalles, setDetalles] = useState([]);
  const detalleRef = useRef([]);
  // Decimales visibles del precio unitario y borrador del modal; no altera el redondeo de los cálculos.
  const [numeroDecimales, setNumeroDecimales] = useState(2);
  const [decimalBorrador, setDecimalBorrador] = useState("2");
  // Guarda la fila, campo y valor que se están editando (cantidad o precio).
  const [edicion, setEdicion] = useState(null);
  // Formulario de alta/edición de cliente y listas dependientes de provincias y ciudades.
  const [formClientes, setFormClientes] = useState(() => clienteVacio(agenciaId));
  const [provincias, setProvincias] = useState([]);
  const [ciudades, setCiudades] = useState([]);
  // Búsqueda por texto y resultados separados para clientes y productos.
  const [busqueda, setBusqueda] = useState("");
  const [clientesLocalizados, setClientesLocalizados] = useState([]);
  const [productosLocalizados, setProductosLocalizados] = useState([]);
  // Estados del catálogo: categorías, categoría activa, productos cargados, cantidad y filtro local.
  const [categorias, setCategorias] = useState([]);
  const [categoriaActual, setCategoriaActual] = useState(null);
  const [productosCatalogo, setProductosCatalogo] = useState([]);
  const [cantidadCatalogo, setCantidadCatalogo] = useState("1");
  const [filtroCatalogo,setFiltroCatalogo] = useState("");
  // Listas de formas SRI, métodos y tipos de cobro. pago almacena lo elegido por el usuario.
  const [Fp, setFp] = useState([]);
  const [MetodoPago, setMetodoPago] = useState([]);
  const [formaPago, setFormaPago] = useState([]);
  const [pago, setPago] = useState(pagoVacio);
  // Órdenes de restaurante disponibles y orden que se está facturando.
  const [procesos, setProcesos] = useState([]);
  const [orden, setOrden] = useState(null);
  // Importes opcionales del documento que se conservan en el modelo existente.
  const [propina, setPropina] = useState(0);
  const [descuento, setDescuento] = useState(0);
  // Estados de envío: carga, factura registrada, resultado incierto y mensaje devuelto por el backend.
  const [cargandoFacturar, setCargandoFacturar] = useState(false);
  const [procesada, setProcesada] = useState(false);
  const [resultadoIncierto, setResultadoIncierto] = useState(false);
  const [autorizacion, setAutorizacion] = useState("");
  // Referencias sincrónicas para evitar envíos/guardados repetidos y bloquear reintentos inseguros.
  const envio = useRef(false), procesadaRef = useRef(false), inciertoRef = useRef(false), guardandoCliente = useRef(false);
  // Contadores de solicitudes. Se incrementan para ignorar respuestas asíncronas antiguas.
  const busquedaClienteId = useRef(0), cargaCiudadesId = useRef(0), catalogoId = useRef(0), formConsultaId = useRef(0);
  // Referencia al campo de código de producto para intentar devolverle el foco al agregar una línea.
  const productoInput = useRef(null);

  // Recalcula totales al cambiar el detalle o la propina, usando el cálculo compartido.
  const totales = useMemo(() => calculosdetallefactura(detalles, propina), [detalles, propina]);
  // Líneas recalculadas y total final utilizados por la tabla, resumen y pago.
  const {facturaDetalle, facturatotalfinal} = totales;
  // mostrar: muestra diálogos para errores/advertencias y registro exitoso, o notificaciones breves de éxito.
  function mostrar(texto, tipo="info") {
    // Evita que una respuesta asíncrona reemplace una confirmación abierta.
    if(confirmacionRef.current) {avisosPendientes.current.push({texto,tipo});return;}
    if(tipo==="error" || tipo==="warning" || tipo==="factura") {
      void Swal.fire({
        icon: tipo==="factura"?"success":tipo,
        title: tipo==="factura"?"Factura registrada":tipo==="warning"?"Atención":"No se pudo completar",
        text: String(texto),
        confirmButtonText:"Aceptar",
        confirmButtonColor:"#0f766e", heightAuto:false,
      });
    } else {
      void Swal.fire({
        toast:true, position:"top-end", icon:"success", title:String(texto),
        showConfirmButton:false, timer:2300, timerProgressBar:true, heightAuto:false,
      });
    }
  }
  // confirmar: solicita una decisión explícita del usuario y devuelve true sólo si confirma.
  async function confirmar(titulo, texto, aceptar="Confirmar") {
    if(confirmacionRef.current) return false;
    // Bloquea confirmaciones simultáneas y actualiza el estado de la interfaz.
    confirmacionRef.current=true;
    setConfirmando(true);
    try {
      const resultado=await Swal.fire({
        icon:"question", title:titulo, text:texto,
        showCancelButton:true, confirmButtonText:aceptar, cancelButtonText:"Cancelar",
        confirmButtonColor:"#0f766e", cancelButtonColor:"#64748b",
        reverseButtons:true, allowOutsideClick:false, heightAuto:false,
      });
      return resultado.isConfirmed;
    // finally restaura el bloqueo incluso si la confirmación falla y procesa los avisos pendientes.
    } finally {
      confirmacionRef.current=false;setConfirmando(false);
      const pendientes=avisosPendientes.current.splice(0);
      if(pendientes.length) {
        // Mostrar mensajes pendientes después de resolver la confirmación.
        const errores=pendientes.filter(a=>a.tipo==="error" || a.tipo==="warning");
        if(errores.length) mostrar(errores.map(a=>a.texto).join("\n"),"error");
        else mostrar(pendientes[pendientes.length-1].texto,pendientes[pendientes.length-1].tipo);
      }
    }
  }
  // cerrar limpia el estado del modal.
  const cerrar = () => { setModal(""); };
  // bloqueo evita editar o volver a facturar durante un envío o cuando su resultado requiere revisión.
  const bloqueo = cargandoFacturar || procesada || resultadoIncierto;
  // consultando indica si existe al menos una tarea de API activa.
  const consultando = Object.values(ocupados).some(Boolean);
  // interfazBloqueada determina si se pueden usar los controles; mostrandoSpinner gobierna la capa de carga.
  const interfazBloqueada = bloqueo || consultando || cargandoInicial || confirmando || agenciaId == null;
  const mostrandoSpinner = cargandoInicial || consultando || cargandoFacturar;

  // api: localiza el grupo y método en serviciosFacturacion. Si falta la función, genera un error descriptivo.
  async function api(grupo, metodo, ...args) {
    const servicio = servicios[grupo];
    if (typeof servicio?.[metodo] !== "function")
      throw new Error("Falta conectar el servicio " + grupo + "." + metodo);
    const res = await servicio[metodo](...args);
    return res;
  }
  // tarea: ejecuta una consulta asíncrona, activa/desactiva su clave de carga y muestra errores controlados.
  async function tarea(clave, contexto, fn) {
    setOcupados(s => ({...s, [clave]:true}));
    try { return await fn(); }
    catch(e) { mostrar(contexto + ": " + errorMsg(e), "error"); return null; }
    finally { setOcupados(s => ({...s, [clave]:false})); }
  }

  // CARGA INICIAL: al cambiar la agencia o la referencia de servicios, consulta todos los datos requeridos.
  // El indicador activo evita actualizar el estado si el componente ya se desmontó o cambió de agencia.
  useEffect(() => {
    if (agenciaId == null) {setCargandoInicial(false);return;}
    let activo = true;
    setCargandoInicial(true);
    const errores = [];
    // cargar: ejecuta una petición y sólo aplica su resultado mientras el efecto continúe activo.
    const cargar = async (grupo, metodo, setter, args=[]) => {
      try { const res = await api(grupo, metodo, ...args); if(activo) setter(res); }
      catch(e) {if(activo) errores.push("No se pudo cargar " + metodo + ": " + errorMsg(e));}
    };
    // Solicitudes paralelas: información de agencia, estado de factura, provincias y catálogos de pago.
    Promise.all([
      cargar("serviceAgencia","datosMiagencia",setAgencia,[agenciaId]),
      cargar("serviceFactura","estadofactura",setEstadoFactura),
      cargar("serviceCiudad","listarProvincias",r => setProvincias(r || [])),
      cargar("serviceFactura","FP",r => setFp(r || [])),
      cargar("serviceFactura","MetodoPago",r => setMetodoPago(r || [])),
      cargar("serviceFactura","Formadepago",r => setFormaPago(r || [])),
    // Cuando todas las consultas terminan, retira el Spinner y reúne los errores de carga.
    ]).finally(() => {
      if(!activo)return;
      setCargandoInicial(false);
      if(errores.length)mostrar(errores.join("\n"),"error");
    });
    // La limpieza del efecto invalida las respuestas de esta ejecución.
    return () => { activo = false; };
    // En el padre, mantenga la referencia de servicios estable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agenciaId, servicios]);

  // =====================================================================
  // 5. DETALLE DE FACTURA Y GESTIÓN DEL CLIENTE
  // =====================================================================
  // cambiarDetalle: recalcula importes y sincroniza la referencia inmediata con el estado de React.
  function cambiarDetalle(nuevo, nuevaPropina=propina) {
    const calculado = calculosdetallefactura(nuevo, nuevaPropina);
    detalleRef.current = calculado.facturaDetalle;
    setDetalles(calculado.facturaDetalle);
  }
  // agregarProducto: recibe el producto y su cantidad, utiliza llenarDetalle y recalcula toda la factura.
  // Si la cantidad o producto son inválidos, informa el error y no cierra el catálogo.
  // Al agregar correctamente restablece los campos y cierra automáticamente el modal de catálogo.
  function agregarProducto(p, q) {
    if (bloqueo) return false;
    try {
      // llenarDetalle agrega la línea o actualiza la cantidad de un producto repetido.
      cambiarDetalle(llenarDetalle(detalleRef.current, p, q));
      setCantidad("1"); setCodigo(""); setCantidadCatalogo("1");
      cerrar(); // Cerrar automáticamente el catálogo al agregar el producto.
      mostrar("Producto agregado.");
      productoInput.current?.focus();
      return true;
    } catch(e) {mostrar(errorMsg(e), "error"); return false;}
  }

  // seleccionarCliente: copia el objeto elegido al estado de facturación y actualiza identificación y correo.
  function seleccionarCliente(c) {
    setCliente(c || null); setCedula(String(c?.cedula ?? ""));
    setEmail(c?.email || ""); setEditarEmail(false);
  }
  // buscarCliente: consulta al backend por identificación y agencia; puede omitir la notificación de éxito.
  async function buscarCliente(identificacion=cedula, notificar=true) {
    const id = String(identificacion).trim();
    if (id.length <= 4) {mostrar("Ingrese una identificación válida.", "error"); return false;}
    // Token de búsqueda: una respuesta anterior no sustituirá al cliente si la identificación cambió.
    const token = ++busquedaClienteId.current;
    setCedula(id); setCliente(null); setEmail(""); setEditarEmail(false);
    return await tarea("cliente","No se pudo buscar el cliente",async () => {
      const res = await api("serviceCliente","BuscarxCedula",id,agenciaId,"1");
      if (token !== busquedaClienteId.current) return false;
      if (!Array.isArray(res) || !res.length) {mostrar("Cliente no existe.", "error");return false;}
      seleccionarCliente(res[0]); if(notificar) mostrar("Cliente agregado.");
      return true;
    });
  }
  // Al modificar la identificación, invalida la consulta anterior y limpia el cliente seleccionado.
  function cambiarCedula(v) { ++busquedaClienteId.current; setCedula(v); setCliente(null);setEmail("");setEditarEmail(false); }
  // Selecciona el consumidor final con la identificación convencional configurada en el módulo.
  function consmumidorFinal() { return buscarCliente("9999999999999"); }
  // actualizarCorreo: guarda el correo del cliente seleccionado en el backend y actualiza la vista.
  async function actualizarCorreo() {
    if (!cliente || !editarEmail) return;
    const valor = email.trim();
    await tarea("email","No se pudo actualizar el correo",async () => {
      await api("serviceCliente","editarCorreo",cliente.id,valor);
      setCliente(c => c ? {...c,email:valor} : c); setEditarEmail(false); mostrar("Correo actualizado.");
    });
  }
  // listarCiudades: consulta las ciudades de una provincia y selecciona la ciudad correspondiente si existe.
  async function listarCiudades(id, ciudad="") {
    // Invalida consultas anteriores para evitar que una provincia antigua sobrescriba la selección actual.
    const token = ++cargaCiudadesId.current;
    setCiudades([]);setFormClientes(s => ({...s,provincia:id,ciudad:""}));
    if(!id) return;
    await tarea("ciudades","No se cargaron las ciudades",async () => {
      const res = await api("serviceCiudad","verCiudadxProvincia",id);
      if(token !== cargaCiudadesId.current) return;
      const lista = res || [];setCiudades(lista);
      const seleccionada = lista.find(c => String(c.id)===String(ciudad)) || lista[0];
      setFormClientes(s => ({...s,ciudad:seleccionada?.id ?? ""}));
    });
  }
  // nuevoCli: vacía el formulario, invalida consultas anteriores y abre el modal de nuevo cliente.
  function nuevoCli() {++formConsultaId.current;++cargaCiudadesId.current;setFormClientes(clienteVacio(agenciaId));setCiudades([]);setModal("cliente");}
  // cargarFormulario: adapta un cliente existente a los campos editables y carga su provincia/ciudad.
  function cargarFormulario(c) {
    setFormClientes({...clienteVacio(agenciaId),
      id:c.id,cedula:String(c.cedula??""),codigo:c.codigo??"",nombre:c.nombre??"",
      apellido:c.apellido??"",telefono:String(c.telefono??""),fijo:String(c.fijo??""),
      direccion:c.direccion??"",email:c.email??"",clienteagenciaId:c.clienteagenciaId??agenciaId,
      provincia:c.ciudad?.provincia?.id ?? "",ciudad:""});
    return listarCiudades(c.ciudad?.provincia?.id,c.ciudad?.id);
  }
  // EditarCli: abre el formulario con los datos del cliente seleccionado.
  function EditarCli() {if(!cliente) return;setModal("cliente");cargarFormulario(cliente);}
  // buscarClientexCedula: al salir del campo de identificación, consulta si el cliente ya existe.
  async function buscarClientexCedula() {
    const id=formClientes.cedula.trim();
    if(!id || formClientes.id) return;
    const token=++formConsultaId.current;
    await tarea("formConsulta","No se pudo consultar la identificación",async () => {
      const res=await api("serviceCliente","BuscarxCedula",id,agenciaId,"1");
      if(token===formConsultaId.current && res?.length) await cargarFormulario(res[0]);
    });
  }
  // formCampo: actualiza una sola propiedad del formulario e invalida una consulta previa.
  function formCampo(k,v) {++formConsultaId.current;setFormClientes(s => ({...s,[k]:v}));}
  // grabarCliente: valida el formulario y guarda un registro nuevo o edita el existente.
  async function grabarCliente(e) {
    e.preventDefault();
    if(guardandoCliente.current) return;
    // Normaliza identificación, nombres y apellidos antes de transmitir los datos.
    const datos={...formClientes,cedula:formClientes.cedula.trim(),nombre:formClientes.nombre.trim().toUpperCase(),apellido:formClientes.apellido.trim().toUpperCase()};
    // Comprueba los formatos básicos por tipo de identificación. No reemplaza las validaciones del backend.
    const tipo=String(datos.codigo).slice(0,2), l=datos.cedula.length, digitos=/^\d+$/.test(datos.cedula);
    const valido=(tipo==="04"&&l===13&&digitos)||(tipo==="05"&&l===10&&digitos)||(["06","08"].includes(tipo)&&l>0)||(tipo==="07"&&datos.cedula==="9999999999999");
    if(!valido || !datos.nombre || !datos.apellido || !datos.telefono.trim() || !datos.provincia || !datos.ciudad) {mostrar("Revise la identificación y los campos obligatorios.","error");return;}
    // Bloquea el guardado repetido hasta que termine la operación.
    guardandoCliente.current=true;
    try {
      await tarea("guardarCliente","No se pudo guardar el cliente",async () => {
        // id=0 llama al endpoint de creación; otro id llama al de edición.
        if(Number(datos.id)===0) await api("serviceCliente","Nuevo",datos);
        else await api("serviceCliente","Editar",datos,datos.id);
        // Tras guardar, cierra el modal y vuelve a consultar al cliente para asignar el registro actualizado.
        cerrar(); if(await buscarCliente(datos.cedula,false))mostrar("Cliente guardado con éxito.","ok");
      });
    } finally {guardandoCliente.current=false;}
  }

  // =====================================================================
  // 6. PRODUCTOS, CATÁLOGO Y EDICIÓN DEL DETALLE
  // =====================================================================
  // buscarProductos: consulta un producto por código y agencia cuando se presiona Añadir o Enter.
  async function buscarProductos() {
    const texto=codigo.trim(), q=numeroValido(cantidad);
    if(!texto) return;
    // No permite cantidades vacías, no numéricas o menores/iguales a cero.
    if(!Number.isFinite(q)||q<=0) {mostrar("Ingrese una cantidad mayor que cero.","error");return;}
    await tarea("producto","No se pudo buscar el producto",async () => {
      const p=await api("serviceProducto","buscarProductoxCodigo",texto,agenciaId);
      if(!p) {mostrar("No existe el producto con código "+texto,"error");return;}
      agregarProducto(p,q);
    });
  }
  // abrirBusqueda: limpia los resultados anteriores y abre el modal de búsqueda por nombre.
  function abrirBusqueda(tipo) {setBusqueda("");setClientesLocalizados([]);setProductosLocalizados([]);setModal(tipo);}
  // localizar: ejecuta la búsqueda correspondiente al modal activo (cliente o producto).
  async function localizar() {
    if(!busqueda.trim())return;
    if(modal==="buscarCliente") await tarea("buscar","No se pudieron localizar clientes",async()=>setClientesLocalizados((await api("serviceCliente","BuscarxnombreApellido",busqueda.trim(),agenciaId,"1"))||[]));
    if(modal==="buscarProducto") await tarea("buscar","No se pudieron localizar productos",async()=>setProductosLocalizados((await api("serviceProducto","localizarProductoxNombre",busqueda.trim().toUpperCase(),agenciaId))||[]));
  }
  // abrirCatalogo: muestra el catálogo amplio y centrado, y carga las categorías si aún no existen.
  async function abrirCatalogo() {
    setModal("catalogo");setCantidadCatalogo("1");setFiltroCatalogo("");
    if(!categorias.length) await tarea("categorias","No se cargaron las categorías",async()=>setCategorias((await api("serviceCategoria","get_categoriaProductos",agenciaId))||[]));
  }
  // verProductosCatalogo: cambia la categoría, limpia el filtro y consulta sus productos.
  async function verProductosCatalogo(id) {
    const token=++catalogoId.current;setCategoriaActual(id);setProductosCatalogo([]);setFiltroCatalogo("");
    await tarea("catalogo","No se cargaron productos",async()=>{
      const res=await api("serviceProducto","listarProductos",id);
      // Sólo utiliza la respuesta de la última categoría solicitada.
      if(token===catalogoId.current)setProductosCatalogo(res||[]);
    });
  }
  // actualizarLinea: modifica cantidad o precio con IVA de la línea elegida y recalcula la factura.
  function actualizarLinea() {
    const n=numeroValido(edicion?.valor);
    if(!Number.isFinite(n)||n<=0) {mostrar("Ingrese un valor mayor que cero.","error");return;}
    // Cuando se modifica el precio con impuestos, lo convierte nuevamente a precio sin impuestos.
    try {
      cambiarDetalle(detalleRef.current.map(d=>d.detalleproducto.id===edicion.id
        ? {...d,[edicion.campo]:edicion.campo==="precio"?precioUnitario(calculaprecioSinimpuestos(n,d.impuesto)):n}:d));
      setEdicion(null);cerrar();mostrar("Detalle actualizado.");
    }catch(e){mostrar(errorMsg(e),"error");}
  }
  // quitarProducto: elimina del detalle el producto que coincide con su ID y vuelve a calcular los importes.
  function quitarProducto(id) {try {cambiarDetalle(detalleRef.current.filter(d=>d.detalleproducto.id!==id));}catch(e){mostrar(errorMsg(e),"error");}}

  // =====================================================================
  // 7. NUEVA FACTURA, NAVEGACIÓN Y ÓRDENES DE RESTAURANTE
  // =====================================================================
  // reiniciar: prepara una factura vacía e invalida las consultas anteriores.
  // conservarAutorizacion permite seguir mostrando la respuesta del backend tras un registro exitoso.
  function reiniciar({conservarAutorizacion=false}={}) {
    // Invalida las peticiones pendientes para que no sobrescriban los datos de la nueva factura.
    ++busquedaClienteId.current;++formConsultaId.current;++cargaCiudadesId.current;++catalogoId.current;
    detalleRef.current=[];setDetalles([]);setCliente(null);setCedula("");setEmail("");setEditarEmail(false);
    setCodigo("");setCantidad("1");setReferencia("");setFacturaSri(true);setPago(pagoVacio());setOrden(null);
    setPropina(0);setDescuento(0);setCategorias([]);setCategoriaActual(null);setProductosCatalogo([]);
    setFormClientes(clienteVacio(agenciaId));setCiudades([]);setEdicion(null);
    // Restablece los estados locales de bloqueo luego de una operación confirmada.
    procesadaRef.current=false;inciertoRef.current=false;setProcesada(false);setResultadoIncierto(false);cerrar();
    if(!conservarAutorizacion)setAutorizacion("");
  }
  // nuevaFactura: pide confirmación si existen productos, reinicia los datos y refresca la agencia.
  async function nuevaFactura() {
    if(envio.current || inciertoRef.current || (procesadaRef.current && orden))return;
    if(detalles.length && !(await confirmar("Nueva factura","Se perderá el detalle actual. ¿Desea continuar?","Nueva factura")))return;
    if(envio.current || inciertoRef.current || (procesadaRef.current && orden))return;
    reiniciar();
    if(agenciaId!=null)tarea("agencia","No se pudo actualizar el emisor",async()=>setAgencia(await api("serviceAgencia","datosMiagencia",agenciaId)));
  }
  // volverMenu: verifica si se puede abandonar el módulo y confirma si hay datos sin guardar.
  async function volverMenu() {
    // No permite salir durante el envío o si existe una factura pendiente de comprobar o una mesa por liberar.
    if(typeof onVolverMenu!=="function" || envio.current || confirmacionRef.current || consultando || cargandoInicial || inciertoRef.current || (procesadaRef.current && orden)) return;
    if((facturaDetalle.length || cliente || cedula.trim() || referencia.trim() || orden) &&
      !(await confirmar("Regresar al menú principal","La factura en preparación no se guardará. ¿Desea salir?","Regresar"))) return;
    // Llama al callback entregado por el componente padre, que hace navigate('/dashboard').
    if(!envio.current && !inciertoRef.current && !(procesadaRef.current && orden)) onVolverMenu();
  }
  // verOrdenes: consulta las mesas/órdenes pendientes de facturación de la agencia.
  async function verOrdenes() {
    setModal("ordenes");
    await tarea("ordenes","No se pudieron cargar las órdenes",async()=>setProcesos((await api("serviceProceso","vermesaafacturar",agenciaId))||[]));
  }
  // seleccionarProceso: carga el detalle de una orden de restaurante, con confirmación si reemplazará productos.
  async function seleccionarProceso(p) {
    if(detalles.length && !(await confirmar("Cargar orden","Se reemplazará el detalle actual.","Cargar orden")))return;
    if(envio.current || procesadaRef.current || inciertoRef.current)return;
    await tarea("cargarOrden","No se pudo cargar la orden",async()=>{
      // Recupera los productos y construye el nuevo detalle usando la misma lógica que una factura manual.
      const res=await api("serviceOrden","ReportedetalleOrden",p.id);
      if(!res?.length)throw new Error("La orden no contiene productos.");
      let nuevo=[];
      for(const d of res)nuevo=llenarDetalle(nuevo,d.product,d.cantidad);
      // No modificar la factura hasta haber validado la orden y su cliente.
      const clientes=await api("serviceCliente","BuscarxCedula",p.cliente.cedula,agenciaId,"1");
      if(!clientes?.length)throw new Error("El cliente de la orden no existe.");
      // Aplica los productos y el cliente únicamente después de validar ambos resultados de la API.
      cambiarDetalle(nuevo,0);setPropina(0);setDescuento(0);setOrden(p);
      seleccionarCliente(clientes[0]);cerrar();mostrar("Orden cargada con éxito.");
    });
  }

  // =====================================================================
  // 8. FORMAS DE COBRO, VALIDACIÓN, ENVÍO Y LIBERACIÓN DE MESA
  // =====================================================================
  // Busca los objetos completos seleccionados para construir la factura que espera el backend.
  const formaSri=Fp.find(f=>String(f.codigo)===pago.sri);
  const metodo=MetodoPago.find(m=>String(m.id)===pago.metodo);
  const tipoCobro=formaPago.find(f=>f.name===pago.tipo);
  // Identifica si el pago es contado o crédito según el catálogo de métodos.
  const esContado=metodo?.name===cash, esCredito=metodo?.name===credit;
  // Define el texto del campo adicional según el tipo de cobro (efectivo, comentario o referencia).
  const etiqueta=pago.tipo===efectivo?"Ingrese el efectivo recibido":pago.tipo==="7. OTROS"?"Comentario":referencias.includes(pago.tipo)?"Número de referencia":"";
  // Interpreta el efectivo recibido y calcula cambio o faltante a partir del total final.
  const recibido=numeroValido(pago.referencia);
  const cambio=pago.tipo===efectivo&&Number.isFinite(recibido)?dinero(recibido-facturatotalfinal):0;
  // cambiarMetodo: actualiza el método; limpia la referencia y asigna NINGUNO en crédito si existe.
  function cambiarMetodo(v) {
    const m=MetodoPago.find(x=>String(x.id)===v);
    setPago(s=>({...s,metodo:v,tipo:m?.name===credit&&formaPago.some(x=>x.name===none)?none:"",referencia:""}));
  }
  // validarFactura: verifica emisor, estado, cliente, productos, límite configurado y endpoint de envío.
  function validarFactura() {
    if(!agenciaInfo || !estadoFactura || agenciaId==null)throw new Error("Faltan datos del emisor o estado de la factura.");
    if(!cliente||String(cliente.cedula)!==cedula.trim())throw new Error("Seleccione un cliente válido.");
    if(!facturaDetalle.length)throw new Error("No existen productos para facturar.");
    if(facturatotalfinal>=limiteConsumidorFinal && String(cliente.cedula)==="9999999999999")throw new Error("Consumidor final no permitido para este importe según la regla configurada.");
    // La modalidad se determina mediante el endpoint específico del servicioFactura.
    const metodoGrabacion = facturaSri ? "grabarFactura" : "grabarFacturaNoSRI";
    if(typeof servicios.serviceFactura?.[metodoGrabacion]!=="function")throw new Error("Falta conectar serviceFactura."+metodoGrabacion);
    // Bloquea el reintento cuando la respuesta del backend es incierta o la factura ya fue registrada.
    if(procesadaRef.current||inciertoRef.current)throw new Error("Verifique la factura anterior antes de reintentar.");
  }
  // facturacionGrabar: valida y abre el formulario de cobro antes de emitir la factura.
  function facturacionGrabar() {
    try{validarFactura();setPago(pagoVacio());setModal("pago");}
    catch(e){mostrar(errorMsg(e),"error");}
  }
  // liberarMesa: si hay una orden asociada, solicita al backend que libere la mesa y cierre la orden.
  async function liberarMesa() {
    if(!orden)return;
    await api("serviceProceso","liberarMesa",orden.mesa.id,orden.id);
  }
  // enviarFactura: punto de entrada de la emisión electrónica o el registro sin SRI.
  // Valida la forma de cobro, solicita confirmación, prepara el objeto y llama al servicio.
  // No se realizan dos envíos simultáneos desde esta instancia del componente.
  async function enviarFactura() {
    if(envio.current || confirmacionRef.current || procesadaRef.current || inciertoRef.current)return;
    // Selecciona el endpoint según el estado del interruptor Emisión SRI.
    const metodoGrabacion = facturaSri ? "grabarFactura" : "grabarFacturaNoSRI";
    try{
      // Valida nuevamente justo antes de enviar e impide el cobro en efectivo insuficiente.
      validarFactura();
      if(formaSri?.id==null || metodo?.id==null || tipoCobro?.id==null || (!esCredito&&!esContado))throw new Error("Seleccione la forma SRI, método y tipo de cobro.");
      if(esContado&&pago.tipo===efectivo&&(!Number.isFinite(recibido)||recibido<facturatotalfinal))throw new Error("Efectivo insuficiente.");
      if(typeof servicios.serviceFactura?.[metodoGrabacion]!=="function")throw new Error("Falta conectar serviceFactura."+metodoGrabacion);
    }catch(e){mostrar(errorMsg(e),"error");return;}
    // Confirma explícitamente el tipo de comprobante y el total que se enviará.
    if(!(await confirmar(
      facturaSri?"Emitir factura electrónica":"Registrar factura sin SRI",
      "Total a facturar: "+moneda(facturatotalfinal),
      "Sí, facturar"
    )))return;
    // Revisa las referencias otra vez después de la confirmación para evitar un segundo envío.
    if(envio.current || procesadaRef.current || inciertoRef.current)return;
    // Mismos campos identificados en FacturarComponent, sin inventar otros.
    // Recalcula importes desde el detalle vigente; separa las líneas del resto de los importes.
    const {facturaDetalle:lineas,...importes}=calculosdetallefactura(detalleRef.current,propina);
    // Objeto de factura compatible con los campos del servicio de facturación existente.
    const nueva={
      // Datos de emisión iniciales: RUC, secuencia, clave de acceso, autorización y XML.
      id:0,ruc:String(agenciaInfo.ruc||""),secuencia:"",claveAcceso:"",estadoAutorizacion:"NO",xml:"",
      // Ambiente y tipo de emisión; la modalidad offline/online proviene del emisor.
      ambiente:String(agenciaInfo.ambiente??""),tipoemision:String(agenciaInfo.tipoEmision??""),
      tipofact:agenciaInfo.offline?"OFFLINE":"ONLINE",enviado:false,pagado:esContado,
      // Totales, descuento, referencia, forma de pago SRI y líneas de la factura.
      ...importes,facturadescuento:descuento,referencia,
      facturaformapago:formaSri,facturadetalle:lineas,facturaestado:estadoFactura,
      // Asocia cliente, usuario y agencia; facturaCobro contiene método, tipo y referencia.
      facturacliente:cliente,facturausuario:usuario,facturaagencia:usuario.agencia,
      facturaCobro:{cobroMetodoPago:metodo,cobroTipoPago:tipoCobro,referencia:pago.referencia},
    };
    // Activa el bloqueo y el Spinner, y cierra el formulario de cobro antes de enviar.
    envio.current=true;setCargandoFacturar(true);cerrar();
    try{
      // Envía al backend. La respuesta se conserva como texto; no implica por sí sola autorización SRI.
      const res=await api("serviceFactura",metodoGrabacion,nueva);
      // Marca la factura registrada localmente y guarda la respuesta recibida.
      procesadaRef.current=true;setProcesada(true);setAutorizacion(String(res?.sri||""));
      // Si se facturó una orden, libera la mesa después de recibir la respuesta de registro.
      if(orden){
        try{await liberarMesa();}
        // Si falla la liberación, informa que no debe facturarse otra vez; conserva la orden para reintentar.
        catch(e){mostrar("Factura registrada, pero no se liberó la mesa. No vuelva a facturar. "+errorMsg(e),"error");return;}
      }
      // Reinicia la pantalla después de completar el registro y la liberación, si correspondía.
      reiniciar({conservarAutorizacion:true});mostrar(String(res?.sri||"El comprobante fue registrado correctamente."),"factura");
    // Si el resultado de la petición es incierto, bloquea reenvíos locales hasta verificarlo en el backend.
    }catch(e){
      inciertoRef.current=true;setResultadoIncierto(true);
      mostrar("No se confirmó el resultado del envío. Verifique en el backend si el comprobante se registró antes de reintentar. "+errorMsg(e),"error");
    // Restablece los indicadores de carga tanto si la petición termina bien como si falla.
    }finally{envio.current=false;setCargandoFacturar(false);}
  }
  // reintentarLiberacion: vuelve a liberar la mesa sin crear una factura adicional.
  async function reintentarLiberacion(){
    if(!procesadaRef.current||!orden||envio.current)return;
    envio.current=true;setCargandoFacturar(true);
    try{await liberarMesa();reiniciar({conservarAutorizacion:true});mostrar("Mesa liberada.","ok");}
    catch(e){mostrar("No se pudo liberar la mesa: "+errorMsg(e),"error");}
    finally{envio.current=false;setCargandoFacturar(false);}
  }

  // =====================================================================
  // 9. DATOS DERIVADOS E INTERFAZ JSX DEL DISEÑO PANORÁMICO
  // =====================================================================
  // Lista de etiquetas/valores del emisor usada en la vista compacta y el modal de información.
  const camposAgencia=[
    ["RUC",agenciaInfo?.ruc],["Razón social",agenciaInfo?.razonSocial],
    ["Nombre comercial",agenciaInfo?.nombreComercial],["Teléfono",agenciaInfo?.telefono],
    ["Número de factura",agenciaInfo?`${agenciaInfo.estab??""}-${agenciaInfo.ptoemision??""} AUTOMÁTICO`:""],
    ["Dirección matriz",agenciaInfo?.direccionMatriz],["Tipo de emisión",agenciaInfo?.tipoEmision],
    ["Ambiente",agenciaInfo?.ambiente],["Modo",agenciaInfo?(agenciaInfo.offline?"OFFLINE":"ONLINE"):""],
    ["Electrónico",agenciaInfo?(agenciaInfo.manuAuto?"SÍ":"NO"):""],
  ];
  // Impide cerrar el modal durante una consulta, confirmación o envío.
  const cerrarModal=()=>{if(!consultando&&!envio.current&&!confirmacionRef.current)cerrar();};
  // Texto del botón de búsqueda según el estado de la tarea.
  const btnBusqueda=ocupados.buscar?"Buscando…":"Buscar";
  // Obtiene la categoría actual y filtra localmente por nombre, código o descripción, sin otra petición.
  const categoriaSeleccionada=categorias.find(c=>c.id===categoriaActual);
  const textoCatalogo=filtroCatalogo.trim().toLocaleLowerCase("es");
  const productosVisibles=productosCatalogo.filter(p=>[p.nombre,p.codigoP,p.descripcion].some(v=>String(v??"").toLocaleLowerCase("es").includes(textoCatalogo)));









  // Vista principal: encabezado, mensajes de estado, acciones, datos, detalle izquierdo, resumen derecho y modales.
  return <div className="qsoft-area min-h-screen w-full min-w-0 max-w-full text-slate-800">
    {/* NAV ÚNICA: título y controles integrados en la misma barra de color azul casi negro. */}
    <nav className="qsoft-nav" aria-label="Facturación electrónica">
      <div className="qsoft-nav-titulo">
        <Icono icono={FaFileInvoiceDollar} size={23} className="text-teal-300"/>
        <h1 className="uppercase min-w-0 break-words text-lg font-bold sm:text-xl">{facturaSri?"FACTURACIÓN ELECTRÓNICA":"Factura manual"}</h1>
        
      </div>
      <div className="qsoft-nav-acciones">
         <button className={primary} type="button" onClick={nuevaFactura} disabled={interfazBloqueada}><Icono icono={FaPlus}/> Nueva factura</button>
      
        {/* El interruptor controla el endpoint de registro. El ambiente se obtiene del emisor. */}
        <label className="qsoft-nav-control cursor-pointer">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-teal-600" checked={facturaSri} disabled={interfazBloqueada} onChange={e=>setFacturaSri(e.target.checked)}/>
          Emisión SRI
        </label>
       
            
         
         {typeof onVolverMenu==="function"&&<button type="button" className="qsoft-nav-control" onClick={volverMenu} disabled={cargandoInicial||consultando||confirmando||cargandoFacturar||resultadoIncierto||(procesada&&!!orden)}><Icono icono={FaArrowLeft}/> Menú principal</button>}
      </div>
    </nav>
    {/* El contenido conserva sus márgenes; la barra superior queda de extremo a extremo. */}
    <main className="min-w-0 p-2 sm:p-4 lg:p-5">
    {/* AVISO DE SESIÓN: sin agencia autenticada se bloquea la facturación. */}
    {agenciaId==null&&<div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Conecte el usuario autenticado y los servicios de facturación para cargar los datos del emisor.</div>}
    {/* AVISO DE ENVÍO INCIERTO: obliga a verificar el comprobante antes de intentar emitir otro. */}
    {resultadoIncierto&&<div className="mb-4 rounded-lg bg-amber-100 p-3 text-sm font-semibold text-amber-900">Envío pendiente de verificación. No se permite reenviar desde esta sesión. Consulte el registro del backend antes de recargar.</div>}
    {/* AVISO DE ORDEN: permite reintentar la liberación de la mesa sin volver a registrar la factura. */}
    {procesada&&orden&&<div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-amber-100 p-3 text-sm">Factura registrada. Falta liberar la orden.<button disabled={cargandoFacturar} className={btn} onClick={reintentarLiberacion}><Icono icono={FaSyncAlt}/> Reintentar liberar mesa</button></div>}
    {/* SPINNER GLOBAL: portal superpuesto durante la carga inicial, consultas o emisión. */}
    {mostrandoSpinner && createPortal(
      <div role="status" aria-live="polite" className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-slate-950/65 p-4 text-center text-white">
        <Spinner />
        <p className="rounded-lg bg-slate-950/70 px-4 py-2 font-semibold">
          {cargandoFacturar?"Procesando factura, espere por favor…":cargandoInicial?"Cargando facturación…":"Consultando información…"}
        </p>
      </div>, document.body
    )}
    {/* FORMULARIO PRINCIPAL: el fieldset deshabilita todas las acciones cuando la interfaz está bloqueada. */}
    <fieldset disabled={interfazBloqueada} className="min-w-0 space-y-3 disabled:opacity-75 sm:space-y-4">
      {/* TARJETAS SUPERIORES: el emisor ocupa la izquierda y el cliente la derecha, como en la referencia. */}
      <div className="qsoft-datos-superiores ">
        <section className="qsoft-emisor" aria-label="Información del emisor">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 bg-cyan-200 p-2 rounded-md">
            <h2 className="flex items-center gap-2 font-bold text-slate-800"><Icono icono={FaBuilding} className="text-teal-700"/> Emisor</h2>
            <button type="button" className="qsoft-link-control" onClick={()=>setModal("emisor")}><Icono icono={FaInfoCircle}/> Ver todo</button>
          </div>
          {/* Razón social como encabezado; el resto se presenta en filas compactas. */}
          <h3 className="mb-1 break-words text-base font-bold text-slate-900">{agenciaInfo?.razonSocial||"—"}</h3>
          {agenciaInfo?.nombreComercial&&agenciaInfo.nombreComercial!==agenciaInfo.razonSocial&&<p className="mb-2 break-words text-xs text-slate-500">{agenciaInfo.nombreComercial}</p>}
          <dl className="qsoft-emisor-datos mt-3">
            <dt>RUC</dt><dd className="tabular-nums">{agenciaInfo?.ruc||"—"}</dd>
            <dt>Factura</dt><dd>{camposAgencia[4][1]||"—"}</dd>
            <dt>Emisión</dt><dd>{[agenciaInfo?.tipoEmision,camposAgencia[8][1]].filter(Boolean).join(" · ")||"—"}</dd>
            
            <dt>Ambiente</dt><dd>{agenciaInfo?.ambiente&&<span className={`rounded-md border px-5 py-1 text-xs font-bold ${String(agenciaInfo.ambiente).toUpperCase()==="PRUEBAS"?"border-amber-400/40  text-white bg-orange-400":"border-teal-400/40 bg-emerald-500  text-white"}`}>  ■ {agenciaInfo.ambiente}</span>}</dd>
             
      
          </dl>
        </section>
        <section className="qsoft-cliente" aria-label="Datos del cliente">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 bg-cyan-200 p-2 rounded-md">
            <h2 className="flex items-center gap-2 font-bold text-slate-800 "><Icono icono={FaUser} className="text-teal-700"/> Cliente</h2>
            <div className="flex flex-wrap items-center gap-1">
              {cliente&&<button type="button" className="qsoft-link-control !bg-amber-300 !text-stone-700" onClick={EditarCli}><Icono icono={FaEdit}/> Editar</button>}
              <button type="button" className="qsoft-link-control  bg-slate-600  !text-white" onClick={nuevoCli}><Icono icono={FaUserPlus}/> Nuevo</button>
            </div>
          </div>
          <div className="qsoft-cliente-campos">
            {/* Identificación con botón de búsqueda integrado. Se mantiene la consulta con Enter. */}
            <Campo etiqueta="Identificación">
              <div className="flex min-w-0 gap-1">
                <input aria-label="Identificación" className={input} value={cedula} onChange={e=>cambiarCedula(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();buscarCliente();}}}/>
                <button className={btn+" qsoft-campo-accion shrink-0"} type="button" onClick={()=>buscarCliente()} disabled={ocupados.cliente} aria-label="Buscar cliente" title="Buscar cliente"><Icono icono={ocupados.cliente?FaSpinner:FaSearch} className={ocupados.cliente?"animate-spin":""}/></button>
              </div>
            </Campo>
            <Campo etiqueta="Cliente" value={nombre(cliente)} disabled/>
            {/* El icono cambia entre editar correo y guardar; no se altera el servicio. */}
            <Campo etiqueta="Correo electrónico">
              <div className="flex min-w-0 gap-1">
                <input aria-label="Correo electrónico" className={input} type="email" value={email} onChange={e=>setEmail(e.target.value)} disabled={!editarEmail}/>
                {cliente&&<button className={btn+" qsoft-campo-accion shrink-0"} type="button" onClick={editarEmail?actualizarCorreo:()=>setEditarEmail(true)} disabled={ocupados.email} aria-label={editarEmail?"Guardar correo":"Editar correo"} title={editarEmail?"Guardar correo":"Editar correo"}><Icono icono={editarEmail?FaSave:FaEdit}/></button>}
              </div>
            </Campo>
            <Campo etiqueta="Referencia" placeholder="Opcional" value={referencia} onChange={e=>setReferencia(e.target.value)}/>
          </div>
          {/* Las acciones de cliente quedan dentro de su propia tarjeta, sin una barra adicional. */}
          <div className="qsoft-cliente-acciones mt-3">
            <button className={btn} type="button" onClick={consmumidorFinal}><Icono icono={FaUser}/> Consumidor final</button>
            <button className={btn} type="button" onClick={()=>abrirBusqueda("buscarCliente")}><Icono icono={FaUsers}/> Localizar</button>
            {cliente?.telefono&&<span className="break-all text-xs text-slate-500">Teléfono: <strong className="font-semibold text-slate-700">{cliente.telefono}</strong></span>}
          </div>
        </section>
      </div>
      {/* DISEÑO 3: cuadrícula panorámica. En escritorio detalle a la izquierda y resumen a la derecha. */}
      <div className="qsoft-distribucion">
        {/* DETALLE GRIS CLARO: título, recuento de líneas, configuración de decimales y catálogo. */}
        <section className="qsoft-detalle" aria-label="Detalle de la factura">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><Icono icono={FaShoppingCart} className="text-teal-700"/> Detalle de la factura</h2>
              <p className="mt-1 text-xs text-slate-500">{facturaDetalle.length} productos en la factura</p>
            </div>
            {/* Acciones del detalle: localizar, catálogo amplio, órdenes de restaurante y decimales. */}
            <div className="flex flex-wrap items-center gap-2">
              {usuario?.agencia?.modoR&&<button className={btn} type="button" onClick={verOrdenes}><Icono icono={FaClipboardList}/> Cargar orden</button>}
              <button className={btn} type="button" onClick={()=>abrirBusqueda("buscarProducto")}><Icono icono={FaSearch}/> Localizar</button>
              <button type="button" className={btn} onClick={()=>{setDecimalBorrador(String(numeroDecimales));setModal("decimales");}}><Icono icono={FaCalculator}/> Decimales: {numeroDecimales}</button>
              <button type="button" className={primary} onClick={abrirCatalogo}><Icono icono={FaListAlt}/> Catálogo</button>
            </div>
          </div>
          {/* ENTRADA DIRECTA: busca por código y cantidad sin recargar la página. */}
          <form className="mb-4 grid min-w-0 grid-cols-[minmax(0,1fr)_90px] gap-2 sm:grid-cols-[minmax(0,1fr)_100px_auto]" onSubmit={e=>{e.preventDefault();buscarProductos();}}>
            <input ref={productoInput} className={input} placeholder="Código del producto" aria-label="Código del producto" value={codigo} onChange={e=>setCodigo(e.target.value)}/>
            <input className={input} type="number" min="0" step="any" aria-label="Cantidad" value={cantidad} onChange={e=>setCantidad(e.target.value)}/>
            <button type="submit" className={primary+" col-span-2 sm:col-span-1"} disabled={ocupados.producto}><Icono icono={ocupados.producto?FaSpinner:FaPlus} className={ocupados.producto?"animate-spin":""}/> {ocupados.producto?"Buscando…":"Añadir"}</button>
          </form>
          {/* TABLA DE FACTURA: cantidades, precios sin IVA, impuestos, base e identificación del producto. */}
          <Tabla detalle cabeceras={["Cantidad","Código","Descripción","Precio sin IVA","Cod. IVA","IVA","Subtotal","Acciones"]}>
            {/* Mensaje visible cuando no se ha añadido ningún producto. */}
            {!facturaDetalle.length&&<Vacio cols={8} texto="Añada productos para comenzar la factura."/>}
            {facturaDetalle.map(d=><tr key={d.detalleproducto.id} className="hover:bg-slate-50">
              {/* Icono amarillo sobre gris: permite editar la cantidad sin perder el resto de la factura. */}
              <TD><div className="flex items-center gap-2">{d.cantidad}<button className={editarDetalle} type="button" aria-label="Editar cantidad" onClick={()=>{setEdicion({id:d.detalleproducto.id,campo:"cantidad",valor:String(d.cantidad)});setModal("linea");}} title="Editar"><Icono icono={FaEdit}/></button></div></TD>
              <TD>{d.detalleproducto.codigoP}</TD><TD className="font-medium">{String(d.detalleproducto.nombre||"").toUpperCase()}</TD>
              {/* El precio mostrado es sin IVA; al editar se abre el precio con impuestos. */}
              <TD><div className="flex items-center gap-2">{moneda(d.precio,numeroDecimales)}<button type="button" className={editarDetalle} aria-label="Editar precio" onClick={()=>{setEdicion({id:d.detalleproducto.id,campo:"precio",valor:dinero(d.precio*(1+d.impuesto/100)).toFixed(2)});setModal("linea");}} title="Editar"><Icono icono={FaEdit}/></button></div></TD>
              {/* Código y porcentaje de impuesto, IVA de la línea y subtotal sin impuestos. */}
              <TD>{d.codimpuesto} ({d.impuesto}%)</TD><TD>{moneda(d.totalImpuesto)}</TD><TD className="font-semibold">{moneda(d.precio*d.cantidad)}</TD>
              {/* Botón rojo para eliminar la línea y recalcular todos los totales. */}
              <TD><button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100" onClick={()=>quitarProducto(d.detalleproducto.id)}><Icono icono={FaTrashAlt}/> Quitar</button></TD>
            </tr>)}
          </Tabla>
        </section>
        {/* RESUMEN: panel derecho fijo al desplazarse en escritorio; en móvil se coloca debajo. */}
        <aside className="qsoft-resumen" aria-label="Resumen de factura">
          <h2 className="qsoft-resumen-titulo"><Icono icono={FaReceipt}/> Resumen de factura</h2>
          <div className="space-y-3 p-4">
          {/* Si se cargó una orden, muestra la mesa y permite quitarla previa confirmación. */}
          {orden&&<div className="flex items-center justify-between gap-2 rounded-lg bg-teal-50 p-3 text-sm font-semibold text-teal-900">{orden.mesa?.nombre}<button type="button" className={btn} onClick={async()=>{if(await confirmar("Quitar orden","Se perderá el detalle de la orden seleccionada.","Quitar orden"))reiniciar();}}><Icono icono={FaTrashAlt}/> Quitar</button></div>}
          {/* Desglosa los subtotales por cada tarifa de IVA configurada en calculosFactura.js. */}
          <dl className="grid gap-2 text-sm">{TARIFAS.map(t=><div className="flex justify-between gap-2" key={t}><dt>Subtotal {t}%</dt><dd className="font-medium tabular-nums">{moneda(totales["facturasubtotal"+t])}</dd></div>)}
          {[["Total sin impuestos",totales.facturasubtotalsinimpuestos],["Impuestos",totales.facturaimpuestos],["Propina",totales.facturapropina]].map(([k,v])=><div key={k} className="flex justify-between gap-2"><dt>{k}</dt><dd className="font-medium tabular-nums">{moneda(v)}</dd></div>)}</dl>
          {/* TOTAL FINAL: importe calculado con impuestos y propina. */}
          <div className="qsoft-total flex flex-wrap items-center justify-between gap-2 rounded-lg p-3"><span className="font-semibold text-teal-900">Total a pagar</span><strong className="break-all text-2xl tabular-nums text-teal-800 sm:text-3xl">{moneda(facturatotalfinal)}</strong></div>
          {/* Abre el modal de cobro si existen cliente, productos y datos del emisor. */}
          <button type="button" className={primary+" w-full py-3"} onClick={facturacionGrabar} disabled={!cliente||!facturaDetalle.length||!agenciaInfo||!estadoFactura}><Icono icono={FaCashRegister} size={18}/> Cobrar y facturar</button>
          </div>
        </aside>
      </div>
    </fieldset>
    {/* Respuesta textual del backend correspondiente a la última factura registrada. */}
    {autorizacion&&<p className="mt-3 break-all rounded-lg bg-white p-3 text-xs font-medium text-slate-600">Respuesta del backend: {autorizacion}</p>}
    {/* MODAL EMISOR: muestra la información completa de la agencia y contabilidad. */}
    {modal==="emisor"&&<Modal titulo="Información de la factura" cerrar={cerrarModal}><dl className="divide-y divide-slate-100">{[...camposAgencia,["Contabilidad",agenciaInfo?(agenciaInfo.contabilidad?"SÍ":"NO"):""]].map(([k,v])=><div key={k} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:justify-between sm:gap-3"><dt>{k}</dt><dd className="min-w-0 break-words font-semibold sm:text-right">{v??"—"}</dd></div>)}</dl></Modal>}
    {/* MODAL DE BÚSQUEDA: clientes por nombre/apellido o productos por nombre. */}
    {(modal==="buscarCliente"||modal==="buscarProducto")&&<Modal titulo={modal==="buscarCliente"?"Localizar clientes":"Localizar productos y servicios"} cerrar={cerrarModal} ancho="max-w-5xl" bloqueado={consultando}>
      <form className="mb-3 flex min-w-0 flex-col gap-2 sm:flex-row" onSubmit={e=>{e.preventDefault();localizar();}}><input className={input} aria-label="Buscar" placeholder={modal==="buscarCliente"?"Nombres o apellidos":"Nombre del producto"} value={busqueda} onChange={e=>setBusqueda(e.target.value)}/><button className={primary} disabled={ocupados.buscar}><Icono icono={ocupados.buscar?FaSpinner:FaSearch} className={ocupados.buscar?"animate-spin":""}/> {btnBusqueda}</button></form>
      {/* Si busca clientes, muestra sus datos y permite elegir uno; si busca productos, permite añadirlo. */}
      {modal==="buscarCliente"?<><p className="mb-2 text-xs text-slate-500">Registros: {clientesLocalizados.length}</p><Tabla cabeceras={["Identificación","Tipo","Cliente","Teléfono","Email","Ciudad","Acción"]}>{!clientesLocalizados.length&&<Vacio cols={7}/>}
        {clientesLocalizados.map(c=><tr key={c.id}><TD>{c.cedula}</TD><TD>{c.codigo}</TD><TD>{nombre(c)}</TD><TD>{c.telefono}</TD><TD>{c.email}</TD><TD>{c.ciudad?.nombre}</TD><TD><button type="button" className={primary} onClick={()=>{seleccionarCliente(c);cerrar();}}><Icono icono={FaCheck}/> Elegir</button></TD></tr>)}</Tabla></>:<><p className="mb-2 text-xs text-slate-500">Registros: {productosLocalizados.length}</p><Tabla cabeceras={["Código","Categoría","Producto","Descripción","Precio","IVA","Acción"]}>{!productosLocalizados.length&&<Vacio cols={7}/>}
        {productosLocalizados.map(p=><tr key={p.id}><TD>{p.codigoP}</TD><TD>{p.category?.nombre}</TD><TD>{p.nombre}</TD><TD>{p.descripcion}</TD><TD>{moneda(p.precio)}</TD><TD>{p.tarifa?.porcentaje}%</TD><TD><button type="button" className={primary} onClick={()=>agregarProducto(p,1)}><Icono icono={FaCheck}/> Elegir</button></TD></tr>)}</Tabla></>}
    </Modal>}
    {/* MODAL CATÁLOGO: ventana centrada de 92% de ancho y 84% de alto en escritorio, con pie fijo. */}
    {modal==="catalogo"&&<Modal titulo="Catálogo de productos y servicios" cerrar={cerrarModal} catalogoGrande bloqueado={consultando} pie={
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div aria-live="polite" className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="flex items-center gap-2 font-medium text-slate-600"><Icono icono={FaShoppingCart}/> {facturaDetalle.length} productos distintos</span>
          <span className="font-bold text-teal-800">Total: {moneda(facturatotalfinal)}</span>
        </div>
        <button type="button" className={primary+" w-full sm:w-auto"} disabled={consultando} onClick={cerrarModal}><Icono icono={FaArrowLeft}/> Volver a la factura</button>
      </div>
    }>
      {/* Interior del catálogo: buscador/selector de cantidad y columnas de categorías y productos. */}
      <div className="flex h-full min-h-0 min-w-0 flex-col">
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_90px] items-end gap-3 border-b border-slate-200 bg-white p-3 sm:grid-cols-[minmax(0,1fr)_150px] sm:px-5">
          <Campo etiqueta="Buscar en la categoría"><div className="relative min-w-0"><Icono icono={FaSearch} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input className={input+" pl-9"} aria-label="Buscar en la categoría" placeholder="Nombre o código" value={filtroCatalogo} onChange={e=>setFiltroCatalogo(e.target.value)}/></div></Campo>
          <Campo etiqueta="Cantidad" type="number" min="0" step="any" value={cantidadCatalogo} onChange={e=>setCantidadCatalogo(e.target.value)}/>
        </div>
        {/* Distribución adaptable: categorías encima en móvil y a la izquierda en escritorio. */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:flex-row">
          {/* CATEGORÍAS: se resaltan las seleccionadas y se consultan sus productos al hacer clic. */}
          <aside className="flex shrink-0 flex-col border-b border-slate-200 bg-white p-3 md:w-60 md:min-h-0 md:border-b-0 md:border-r md:p-4 xl:w-72">
            <h3 className="mb-2 flex shrink-0 items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">Categorías <span className="rounded bg-slate-100 px-2 py-1 text-slate-600">{categorias.length}</span></h3>
            <div className="flex min-h-0 min-w-0 gap-2 overflow-x-auto pb-1 md:flex-1 md:flex-col md:overflow-x-hidden md:overflow-y-auto md:pr-1" aria-label="Categorías de productos">
              {categorias.map(c=><button key={c.id} type="button" className={(categoriaActual===c.id?primary:btn)+" shrink-0 text-left md:w-full md:justify-start"} aria-pressed={categoriaActual===c.id} disabled={ocupados.catalogo} onClick={()=>verProductosCatalogo(c.id)}><span className="min-w-0 break-words">{c.nombre}</span></button>)}
            </div>
            {!categorias.length&&!consultando&&<p className="text-sm text-slate-500">No hay categorías disponibles.</p>}
          </aside>
          {/* PRODUCTOS: tarjetas desplazables; se filtran por el texto de búsqueda. */}
          <section className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900">{categoriaSeleccionada?.nombre||"Productos y servicios"}</h3>
              <span className="text-sm text-slate-500">{productosVisibles.length} productos</span>
            </div>
            {/* Muestra estados de selección, carga y resultados vacíos antes de mostrar las tarjetas. */}
            {!categoriaSeleccionada?<div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500"><Icono icono={FaBoxOpen} size={30} className="mx-auto mb-3 text-slate-400"/>Seleccione una categoría para ver los productos.</div>:ocupados.catalogo?<p>Cargando productos…</p>:!productosVisibles.length?<div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">{textoCatalogo?"No se encontraron productos con ese nombre o código.":"No hay productos disponibles en esta categoría."}</div>:
            <div className="grid gap-2 sm:gap-3" style={{gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,145px),1fr))"}}>
              {/* Cada tarjeta llama a agregarProducto con la cantidad indicada; sólo se cierra cuando se agrega correctamente. */}
              {productosVisibles.map(p=><button key={p.id} type="button" className="group flex min-h-[135px] min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition-colors hover:border-teal-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700" onClick={()=>agregarProducto(p,cantidadCatalogo)}>
                {/* Franja de color configurada para el producto, con color verde de respaldo. */}
                <span aria-hidden="true" className="h-1.5 w-full shrink-0" style={{backgroundColor:p.color||"#0f766e"}}/>
                <span className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3">
                  <span className="min-w-0">
                    <span className="block break-all text-[11px] font-medium text-slate-500">{p.codigoP||""}</span>
                    <span className="mt-1 block break-words text-sm font-bold text-slate-800 sm:text-base">{p.nombre}</span>
                  </span>
                  <span className="flex flex-wrap items-center justify-between gap-1">
                    {/* Precio unitario mostrado desde la ficha del producto. */}
                    <span className="break-all text-lg font-bold tabular-nums text-teal-800">{moneda(p.precio)}</span>
                    <span aria-hidden="true" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 group-hover:bg-teal-700 group-hover:text-white"><Icono icono={FaPlus}/></span>
                  </span>
                </span>
              </button>)}
            </div>}
          </section>
        </div>
      </div>
    </Modal>}
    {/* MODAL CLIENTE: alta o edición; valida campos obligatorios y carga las ciudades de la provincia. */}
    {modal==="cliente"&&<Modal titulo={Number(formClientes.id)?"Editar cliente":"Nuevo cliente"} cerrar={cerrarModal} bloqueado={consultando}>
      <form onSubmit={grabarCliente} className="space-y-4"><div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo etiqueta="Tipo de identificación"><select required className={input} value={formClientes.codigo} onChange={e=>formCampo("codigo",e.target.value)}><option value="">Seleccione</option>{["04-RUC","05-CEDULA","06-PASAPORTE","07-CONSUMIDOR FINAL","08-IDENT EXT"].map(t=><option key={t}>{t}</option>)}</select></Campo>
        <Campo etiqueta="Cédula / RUC" required value={formClientes.cedula} onChange={e=>formCampo("cedula",e.target.value)} onBlur={buscarClientexCedula}/>
        {[["nombre","Nombres",true],["apellido","Apellidos",true],["telefono","Teléfono celular",true],["fijo","Teléfono fijo",false],["email","Correo electrónico",false],["direccion","Dirección",false]].map(([k,t,r])=><Campo key={k} etiqueta={t} required={r} type={k==="email"?"email":"text"} value={formClientes[k]??""} onChange={e=>formCampo(k,e.target.value)}/>)}
        <Campo etiqueta="Provincia"><select className={input} required value={formClientes.provincia??""} onChange={e=>listarCiudades(e.target.value)}><option value="">Seleccione</option>{provincias.map(p=><option key={p.id} value={p.id}>{p.nombre}</option>)}</select></Campo>
        <Campo etiqueta="Ciudad"><select className={input} required disabled={ocupados.ciudades} value={formClientes.ciudad??""} onChange={e=>formCampo("ciudad",ciudades.find(c=>String(c.id)===e.target.value)?.id??"")}><option value="">Seleccione</option>{ciudades.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Campo>
        </div><div className="flex justify-end"><button className={primary+" w-full sm:w-auto"} disabled={consultando} type="submit"><Icono icono={ocupados.guardarCliente?FaSpinner:FaSave} className={ocupados.guardarCliente?"animate-spin":""}/> {ocupados.guardarCliente?"Guardando…":"Guardar cliente"}</button></div>
      </form>
    </Modal>}
    {/* MODAL DECIMALES: permite entre 0 y 6 decimales visibles, sin alterar el cálculo compartido. */}
    {modal==="decimales"&&<Modal titulo="Número de decimales" ancho="max-w-sm" cerrar={cerrarModal}><form className="flex gap-2" onSubmit={e=>{e.preventDefault();const n=numeroValido(decimalBorrador);if(!Number.isInteger(n)||n<0||n>6){mostrar("Use entre 0 y 6 decimales.","error");return;}setNumeroDecimales(n);cerrar();}}><input className={input} aria-label="Número de decimales" type="number" min="0" max="6" step="1" value={decimalBorrador} onChange={e=>setDecimalBorrador(e.target.value)}/><button className={primary}><Icono icono={FaCheck}/> Aplicar</button></form><p className="mt-2 text-xs text-slate-500">Afecta la presentación del precio unitario; los cálculos mantienen seis decimales.</p></Modal>}
    {/* MODAL EDICIÓN: cambia cantidad o precio de una línea y recalcula el detalle. */}
    {modal==="linea"&&edicion&&<Modal titulo={edicion.campo==="precio"?"Nuevo precio con impuestos":"Editar cantidad"} ancho="max-w-sm" cerrar={cerrarModal}><form className="flex gap-2" onSubmit={e=>{e.preventDefault();actualizarLinea();}}><input autoFocus className={input} aria-label="Nuevo valor" type="number" min="0" step="any" value={edicion.valor} onChange={e=>setEdicion(s=>({...s,valor:e.target.value}))}/><button className={primary}><Icono icono={FaSave}/> Guardar</button></form></Modal>}
    {/* MODAL ÓRDENES: lista las mesas pendientes, con cliente y total de la orden. */}
    {modal==="ordenes"&&<Modal titulo="Órdenes por cobrar" cerrar={cerrarModal} bloqueado={consultando}>
      {consultando&&<p className="mb-3 text-sm text-slate-500">Cargando órdenes…</p>}{!procesos.length&&!consultando&&<p>No existen órdenes por cobrar.</p>}<div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{procesos.map(p=><button type="button" key={p.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left hover:border-teal-600 disabled:opacity-50" onClick={()=>seleccionarProceso(p)} disabled={consultando}><p className="text-xs text-slate-500">{p.mesa?.type}</p><p className="font-bold">{p.mesa?.nombre}</p><p className="truncate text-sm">{nombre(p.cliente)}</p><p className="mt-3 text-xl font-bold text-teal-700">{moneda(p.total)}</p></button>)}</div>
    </Modal>}
    {/* MODAL PAGO: forma SRI, método, tipo de cobro y dato adicional según el método. */}
    {modal==="pago"&&<Modal titulo="Forma de pago" ancho="max-w-md" cerrar={cerrarModal} bloqueado={confirmando}>
      <form className="min-w-0 space-y-4" onSubmit={e=>{e.preventDefault();enviarFactura();}}>
        {/* Total a pagar tomado de los cálculos actuales. */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-teal-50 p-3 sm:p-4"><span className="font-semibold">Total a pagar</span><strong className="break-all text-2xl text-teal-800 sm:text-3xl">{moneda(facturatotalfinal)}</strong></div>
        <Campo etiqueta="Forma de pago SRI"><select className={input} required value={pago.sri} onChange={e=>setPago(s=>({...s,sri:e.target.value}))}><option value="">Seleccione</option>{Fp.map(f=><option key={f.id??f.codigo} value={f.codigo}>{f.formapago}</option>)}</select></Campo>
        <Campo etiqueta="Método de pago"><select className={input} required value={pago.metodo} onChange={e=>cambiarMetodo(e.target.value)}><option value="">Seleccione</option>{MetodoPago.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></Campo>
        {/* El tipo de pago queda bloqueado cuando el método es crédito. */}
        {(esContado||esCredito)&&<Campo etiqueta="Tipo de pago"><select className={input} required disabled={esCredito} value={pago.tipo} onChange={e=>setPago(s=>({...s,tipo:e.target.value,referencia:""}))}><option value="">Seleccione</option>{formaPago.map(f=><option key={f.id} value={f.name}>{f.name}</option>)}</select></Campo>}
        {/* Referencia, comentario o efectivo recibido; el estado pago se actualiza sin recargar. */}
        {etiqueta&&<Campo etiqueta={etiqueta} type={pago.tipo===efectivo?"number":"text"} min={pago.tipo===efectivo?0:undefined} step={pago.tipo===efectivo?"0.01":undefined} value={pago.referencia} onChange={e=>setPago(s=>({...s,referencia:e.target.value}))}/>}
        {/* Muestra el faltante o el cambio para cobro en efectivo. */}
        {pago.tipo===efectivo&&<div className="flex justify-between rounded-lg bg-slate-100 p-3 text-sm font-semibold"><span>{cambio<0?"Faltante":"Cambio"}</span><span>{moneda(Math.abs(cambio))}</span></div>}
        {/* Cancelar cierra el modal; Facturar valida y confirma antes de llamar al servicio. */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end"><button type="button" className={btn} onClick={cerrar}><Icono icono={FaTimes}/> Cancelar</button><button className={primary} type="submit" disabled={formaSri?.id==null||metodo?.id==null||tipoCobro?.id==null||cargandoFacturar||confirmando}><Icono icono={FaFileInvoiceDollar}/> Facturar</button></div>
      </form>
    </Modal>}
    </main>
  </div>;
}

// COMPONENTE PRINCIPAL: JWT + NAVEGACIÓN
// =====================================================================
// 10. COMPONENTE PRINCIPAL: JWT, ESTILOS Y NAVEGACIÓN
// =====================================================================
// Facturacion es el componente exportado e instalado en la ruta protegida de la aplicación.
function Facturacion() {
  // Obtiene la función de navegación del BrowserRouter existente y lee el token almacenado.
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  // Transforma el token en el objeto usuario requerido por el módulo; recalcula cuando cambia el token.
  const usuario = useMemo(() => {
    // Si no existe token, no hay agencia ni usuario habilitados para facturar.
    if (!token) return null;

    try {
      // Decodifica el JWT sólo para leer sus campos, sin enviar ni mostrar su contenido.
      const decoded = jwtDecode(token);

      // Adaptar los campos planos del JWT al modelo de facturación.
      if (decoded.usuarioId == null || decoded.usuarioAgenciaid == null) {
        return null;
      }

      // Mapea los nombres exactos de las propiedades del JWT que usa el proyecto.
      return {
        id: decoded.usuarioId,
        // Construye agencia: ID, modo restaurante, identidad comercial, contacto y ambiente.
        agencia: {
          id: decoded.usuarioAgenciaid,
          modoR: decoded.UsuarioAgenciamodoR === true,
          ruc: decoded.usuarioAgenciaruc,
          razonSocial: decoded.usuarioRazonSocial,
          nombreComercial: decoded.usuarioNombreComercial,
          telefono: decoded.usuarioAgenciatelefono,
          direccionMatriz: decoded.UsuarioAgenciaMatriz,
          ambiente: decoded.UsuarioAmbiente,
        },
      };
    } catch {
      // No imprimir el token ni los datos personales de la sesión.
      return null;
    }
  }, [token]);

  // Inyecta los estilos y monta el módulo completo con identidad, servicios y navegación.
  return (
    <div className="min-h-screen w-full min-w-0 max-w-full">
      {/* CSS específico de la distribución panorámica, además de las clases Tailwind. */}
      <style>{ESTILOS_FACTURACION}</style>
      {/* El módulo contiene la única nav oscura con título, emisión SRI y navegación. */}
      {/* Entrega los servicios y datos del usuario. La key reinicia el módulo si se cambia de agencia. */}
      <FacturacionModulo
        key={usuario?.agencia?.id ?? "sin-agencia"}
        usuario={usuario}
        servicios={serviciosFacturacion}
        onVolverMenu={() => navigate("/dashboard")}
      />
    </div>
  );
}

// Exportación por defecto para que React Router pueda importar Facturacion desde facturacion.js.
export default Facturacion;
