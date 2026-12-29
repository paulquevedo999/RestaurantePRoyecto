// =======================================================================
// QSoft - REPORTES GRÁFICOS | React + JavaScript + Tailwind CSS
// Ruta: src/pages/reportes/ReporteGraficas.js
// Reutiliza los servicios, la sesión JWT, SweetAlert2 y Spinner existentes.
// Cuadrante de barras, línea, pastel y dona; no requiere librerías nuevas.
// =======================================================================
import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import Swal from "sweetalert2";
import Spinner from "../../componets/Spinner.js";
import { serviceFactura } from "../../services/ServiceFactura";
import { BsBarChartSteps } from "react-icons/bs";


import {
  FaChartBar, FaChartLine, FaArrowLeft, FaCalendarAlt, FaSearch,
  FaDollarSign, FaTable, FaChartPie, FaCircleNotch, FaThLarge,
} from "react-icons/fa";

// 1. Estilos reutilizables y configuración de reportes.
const card = "min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";
const field = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";
const money = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });
const decimal = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 6 });
// 2. Funciones auxiliares: fechas, sesión y normalización de respuestas.
// Fecha de hoy en Ecuador, sin desplazamientos causados por UTC.
function hoy() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guayaquil", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (tipo) => partes.find((p) => p.type === tipo)?.value;
  return [get("year"), get("month"), get("day")].join("-");
}

function fechaValida(fecha) {
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const d = new Date(fecha + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === fecha;
}

// El campo dia es una fecha de agrupación del servidor; conservar su día ISO.
function fechaDia(valor) {
  if (typeof valor !== "string") return null;
  const match = valor.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T ])/);
  return match && fechaValida(match[1]) ? match[1] : null;
}

function fechaVisible(fecha) {
  return fecha.split("-").reverse().join("/");
}

function numero(valor) {
  // Evita convertir null, cadenas vacías o booleanos en cero.
  if (typeof valor !== "number" && typeof valor !== "string") return null;
  if (typeof valor === "string" && !valor.trim()) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function sesion() {
  try {
    const token = localStorage.getItem("token");
    return token ? jwtDecode(token) : null;
  } catch {
    return null;
  }
}

function obtenerFilas(respuesta) {
  // El contrato normal es un arreglo; también admite envoltorios comunes.
  if (Array.isArray(respuesta)) return respuesta;
  if (Array.isArray(respuesta?.data)) return respuesta.data;
  if (Array.isArray(respuesta?.rows)) return respuesta.rows;
  throw new Error("La API no devolvió un listado de registros.");
}

function normalizarFacturacion(respuesta) {
  // El TS de Angular confirma estos dos campos: dia y facturatotalfinal.
  // La suma se hace en centavos para evitar errores de punto flotante.
  const dias = new Map();
  obtenerFilas(respuesta).forEach((fila, index) => {
    const dia = fechaDia(fila?.dia);
    const total = numero(fila?.facturatotalfinal);
    const centavos = total === null ? NaN : Math.round(total * 100);
    if (!dia || !Number.isSafeInteger(centavos)) {
      throw new Error("Registro " + (index + 1) + ": falta un día válido o el total facturado.");
    }
    const suma = (dias.get(dia) || 0) + centavos;
    if (!Number.isSafeInteger(suma)) throw new Error("El total supera el rango numérico seguro.");
    dias.set(dia, suma);
  });

  let acumulado = 0;
  return Array.from(dias.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dia, centavos]) => {
      acumulado += centavos;
      if (!Number.isSafeInteger(acumulado)) throw new Error("El acumulado supera el rango numérico seguro.");
      return { dia, total: centavos / 100, acumulado: acumulado / 100 };
    });
}

// 3. Pequeños componentes gráficos responsivos.
function Indicador({ label, value, detail, icon: Icon }) {
  return (
    <div className={card}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        <span className="rounded-lg bg-teal-50 p-2 text-teal-700"><Icon aria-hidden="true" /></span>
      </div>
      <p className="mt-3 break-words text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">{value}</p>
      {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
    </div>
  );
}

// Paleta compartida entre los segmentos, barras y leyendas.
const colores = [
  "#0f766e", "#2563eb", "#d97706", "#7c3aed", "#db2777",
  "#0891b2", "#65a30d", "#475569", "#94a3b8",
];

// Gráfico de columnas verticales. El eje parte de cero y conserva negativos.
// En rangos largos se puede desplazar horizontalmente, incluso en celulares.
function Barras({ title, rows, format }) {
  // Se utiliza una sola gráfica SVG para reducir los niveles de JSX.
  const min = rows.reduce((v, r) => Math.min(v, r.value), 0);
  const maxValor = rows.reduce((v, r) => Math.max(v, r.value), 0);
  const max = min === maxValor ? 1 : maxValor;
  const width = Math.max(500, 120 + rows.length * 76);
  const height = 290;
  const left = 100;
  const top = 16;
  const plotWidth = width - left - 12;
  const plotHeight = 205;
  const step = plotWidth / Math.max(rows.length, 1);
  const y = (v) => top + ((max - v) / (max - min)) * plotHeight;
  const ticks = [0, 1, 2, 3, 4].map((i) => max - (max - min) * i / 4);

  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 text-base font-bold text-slate-800">
        <FaChartBar className="text-teal-700" aria-hidden="true" />
        {title}
      </h2>

      <div className="mt-4 overflow-x-auto">
        <svg
          viewBox={"0 0 " + width + " " + height}
          className="block w-full"
          style={{ minWidth: width }}
          height={height}
          role="img"
          aria-label={title}
        >
          {ticks.map((v, i) => (
            <g key={i}>
              <line x1={left} x2={width - 12} y1={y(v)} y2={y(v)} stroke="#e2e8f0" />
              <text x={left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#64748b">
                {format(v)}
              </text>
            </g>
          ))}

          <line x1={left} x2={width - 12} y1={y(0)} y2={y(0)} stroke="#94a3b8" />

          {rows.map((r, i) => {
            const x = left + step * (i + 0.5);
            const barWidth = Math.min(40, step * 0.58);
            return (
              <g key={r.dia || i}>
                <title>{r.label + ": " + format(r.value)}</title>
                <rect
                  x={x - barWidth / 2}
                  y={Math.min(y(0), y(r.value))}
                  width={barWidth}
                  height={Math.abs(y(0) - y(r.value))}
                  fill={r.value < 0 ? "#e11d48" : "#0f766e"}
                  rx="2"
                />
                <text x={x} y={top + plotHeight + 19} textAnchor="middle" fontSize="10" fill="#64748b">
                  {r.label}
                </text>
                <text x={x} y={top + plotHeight + 36} textAnchor="middle" fontSize="10" fill="#334155">
                  {format(r.value)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="mt-2 text-xs text-slate-500">
        Desplaza la gráfica horizontalmente si hay muchas fechas.
      </p>
    </section>
  );
}

// Gráfica lineal acumulada. El eje X usa la distancia real entre las fechas,
// no supone que los días sin registros tienen ventas, y conserva negativos.
function LineaAcumulada({ rows, format }) {
  const ancho = 640;
  const alto = 284;
  const margen = { izquierda: 112, derecha: 19, arriba: 17, abajo: 42 };
  const w = ancho - margen.izquierda - margen.derecha;
  const h = alto - margen.arriba - margen.abajo;
  const min = rows.reduce((n, r) => Math.min(n, r.value), 0);
  const maxOriginal = rows.reduce((n, r) => Math.max(n, r.value), 0);
  const max = min === maxOriginal ? 1 : maxOriginal;
  const tiempo = (fecha) => Date.parse(fecha + "T00:00:00Z");
  const primero = tiempo(rows[0].dia);
  const ultimo = tiempo(rows[rows.length - 1].dia);
  const x = (r) => margen.izquierda + (primero === ultimo ? w / 2 : (tiempo(r.dia) - primero) / (ultimo - primero) * w);
  const y = (v) => margen.arriba + (max - v) / (max - min) * h;
  const ticks = [0, 1, 2, 3, 4].map((n) => max - (max - min) * n / 4);
  const etiquetas = [...new Set([0, Math.round((rows.length - 1) / 2), rows.length - 1])];
  const puntos = rows.map((r) => x(r) + "," + y(r.value)).join(" ");
  const ultimoValor = rows[rows.length - 1].value;
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-800">
          <FaChartLine className="text-teal-700" aria-hidden="true" /> Evolución de ventas acumuladas
        </h2>
        <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">{format(ultimoValor)}</span>
      </div>
      <div className="mt-3 overflow-x-auto">
        <svg viewBox={"0 0 " + ancho + " " + alto} className="block w-full min-w-[480px]"
          role="img" aria-label="Evolución del importe total facturado acumulado por fecha">
          {ticks.map((v, i) => (
            <g key={i}>
              <line x1={margen.izquierda} y1={y(v)} x2={ancho - margen.derecha} y2={y(v)} stroke="#e2e8f0" />
              <text x={margen.izquierda - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#64748b">{format(v)}</text>
            </g>
          ))}
          <line x1={margen.izquierda} y1={y(0)} x2={ancho - margen.derecha} y2={y(0)} stroke="#94a3b8" />
          <polyline points={puntos} fill="none" stroke="#2563eb" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
          {rows.map((r) => (
            <circle key={r.dia} cx={x(r)} cy={y(r.value)} r={rows.length > 60 ? 1.5 : 3.5}
              fill="#2563eb" stroke="white" strokeWidth="0.6">
              <title>{r.label}: {format(r.value)}</title>
            </circle>
          ))}
          {etiquetas.map((i) => (
            <text key={i} x={x(rows[i])} y={alto - 15}
              textAnchor={rows.length === 1 ? "middle" : i === 0 ? "start" : i === rows.length - 1 ? "end" : "middle"}
              fontSize="11" fill="#64748b">{rows[i].label}</text>
          ))}
        </svg>
      </div>
      <p className="mt-2 text-xs text-slate-500">Suma acumulada de los importes recibidos. Cada punto corresponde a una fecha con registros.</p>
    </section>
  );
}

// El gráfico de dona presenta las ventas agrupadas por semanas calendario
// (lunes a domingo), usando únicamente los días incluidos en la consulta.
function ventasPorSemana(datos) {
  const semanas = new Map();
  datos.forEach((d) => {
    const lunes = new Date(d.dia + "T00:00:00Z");
    lunes.setUTCDate(lunes.getUTCDate() - ((lunes.getUTCDay() + 6) % 7));
    const clave = lunes.toISOString().slice(0, 10);
    const suma = (semanas.get(clave) || 0) + Math.round(d.total * 100);
    semanas.set(clave, suma);
  });
  return Array.from(semanas.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dia, centavos]) => ({
      label: "Sem. del " + fechaVisible(dia),
      value: centavos / 100,
    }));
}

// Preparar la distribución porcentual. Un pastel representa partes de un total:
// no tiene sentido con cantidades negativas, total cero o importes acumulados.
// Para períodos largos, los días de menor importe se reúnen en «Otros días».
function distribucionPastel(rows, etiquetaOtros = "Otros días") {
  if (rows.some((r) => !Number.isFinite(r.value) || r.value < 0)) return null;
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  if (!Number.isFinite(total) || total <= 0) return null;
  const ordenados = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  const principales = ordenados.slice(0, 8);
  const otros = ordenados.slice(8);
  if (otros.length) {
    principales.push({ label: etiquetaOtros + " (" + otros.length + ")", value: otros.reduce((s, r) => s + r.value, 0) });
  }

  let inicio = 0;
  const sectores = principales.map((r, i) => {
    const porcentaje = r.value / total * 100;
    const fin = i === principales.length - 1 ? 100 : Math.min(100, inicio + porcentaje);
    const sector = { ...r, porcentaje, inicio, fin, color: colores[i] };
    inicio = fin;
    return sector;
  });
  return { total, sectores };
}

// Gráfico circular completo (pastel) o con centro vacío (dona).
function Pastel({ rows, format, dona = false, title, detail, etiquetaOtros }) {
  const info = distribucionPastel(rows, etiquetaOtros);
  const [activo, setActivo] = useState(null);
  const seleccionado = info?.sectores[activo];
  const gradiente = info ? "conic-gradient(" + info.sectores
    .map((s) => s.color + " " + s.inicio + "% " + s.fin + "%")
    .join(", ") + ")" : "";
  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 text-base font-bold text-slate-800">
        {dona ? <FaCircleNotch className="text-teal-700" aria-hidden="true" /> : <FaChartPie className="text-teal-700" aria-hidden="true" />} {title}
      </h2>
      {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
      {!info ? (
        <p className="my-14 text-center text-sm text-slate-500">
          La distribución porcentual no se puede representar con importes negativos o un total de cero.
        </p>
      ) : (
        <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row md:flex-col xl:flex-row">
          <div className="relative flex aspect-square w-full max-w-[210px] shrink-0 items-center justify-center rounded-full"
            style={{ background: gradiente }} role="img" aria-label={title}>
            {dona && (
              <div className="flex h-[61%] w-[61%] flex-col items-center justify-center rounded-full bg-white px-2 text-center">
                <span className="text-[10px] text-slate-500">{seleccionado ? seleccionado.label : "Total"}</span>
                <span className="break-all text-xs font-bold text-slate-900 sm:text-sm">{format(seleccionado ? seleccionado.value : info.total)}</span>
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1 self-stretch max-h-[285px] overflow-y-auto">
            {info.sectores.map((s, i) => (
              <button type="button" key={s.label} aria-pressed={activo === i}
                onClick={() => setActivo(activo === i ? null : i)}
                className={"grid w-full grid-cols-[12px_minmax(0,1fr)_auto] items-center gap-2 rounded-md p-2 text-left text-xs " +
                  (activo === i ? "bg-slate-100 ring-1 ring-slate-300" : "hover:bg-slate-50")}>
                <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: s.color }} />
                <span className="break-words text-slate-600">{s.label}<span className="block text-[10px] text-slate-500">{format(s.value)}</span></span>
                <span className="font-semibold tabular-nums text-slate-800">{s.porcentaje.toLocaleString("es-EC", { maximumFractionDigits: 1 })}%</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {seleccionado && !dona && (
        <p className="mt-4 rounded-lg bg-slate-100 p-3 text-center text-xs font-semibold text-slate-700">
          {seleccionado.label}: {format(seleccionado.value)} · {seleccionado.porcentaje.toLocaleString("es-EC", { maximumFractionDigits: 1 })}%
        </p>
      )}
    </section>
  );
}

function EstadoVacio({ consulted }) {
  return (
    <div className={card + " flex min-h-[230px] flex-col items-center justify-center text-center"}>
      <FaChartBar className="mb-3 text-4xl text-slate-300" aria-hidden="true" />
      <h2 className="font-bold text-slate-700">{consulted ? "No existen registros" : "Genera un reporte"}</h2>
      <p className="mt-1 max-w-sm text-sm text-slate-500">
        {consulted ? "Prueba con otro rango de fechas." : "Selecciona las fechas y presiona Consultar."}
      </p>
    </div>
  );
}

// 4. Panel del reporte de facturación diaria.
function FacturacionDiaria({ datos }) {
  // Se abre el cuadrante por defecto. Se puede ampliar una gráfica individual.
  const [vista, setVista] = useState("cuadrante");
  const total = datos[datos.length - 1].acumulado;
  const mayor = datos.reduce((mejor, d) => d.total > mejor.total ? d : mejor, datos[0]);
  const diarios = datos.map((d) => ({ dia: d.dia, label: fechaVisible(d.dia), value: d.total }));
  const acumulados = datos.map((d) => ({ dia: d.dia, label: fechaVisible(d.dia), value: d.acumulado }));
  const semanales = ventasPorSemana(datos);
  const opciones = [
    { id: "cuadrante", label: "Cuadrante", icon: FaThLarge },
    { id: "barras", label: "Barras", icon: FaChartBar },
    { id: "linea", label: "Línea", icon: FaChartLine },
    { id: "pastel", label: "Pastel", icon: FaChartPie },
    { id: "dona", label: "Dona", icon: FaCircleNotch },
  ];
  const mostrar = (id) => vista === "cuadrante" || vista === id;
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador label="Total facturado" value={money.format(total)} icon={FaDollarSign} />
        <Indicador label="Días con registros" value={decimal.format(datos.length)} icon={FaCalendarAlt} />
        <Indicador label="Promedio por día registrado" value={money.format(total / datos.length)} icon={FaChartBar} />
        <Indicador label="Día de mayor facturación" value={money.format(mayor.total)} detail={fechaVisible(mayor.dia)} icon={FaChartLine} />
      </div>
      {/* Selector opcional para consultar el cuadrante completo o ampliar una gráfica. */}
      <div className={card + " flex flex-wrap items-center justify-between gap-3"}>
        <h2 className="text-sm font-bold text-slate-800">Visualización de ventas</h2>
        <div className="flex flex-wrap gap-2">
          {opciones.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setVista(id)}
              aria-pressed={vista === id}
              className={button + (vista === id ? " bg-[#142234] text-white" : " border border-slate-300 bg-white text-slate-600")}>
              <Icon aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
      </div>
      {/* Cuadrante 2 × 2 en tabletas y escritorio, una columna en celulares. */}
      <div className={"grid grid-cols-1 gap-4 " + (vista === "cuadrante" ? "md:grid-cols-2" : "")}>
        {mostrar("barras") && (
          <Barras title="Ventas por día" rows={diarios} format={(n) => money.format(n)} />
        )}
        {mostrar("linea") && (
          <LineaAcumulada rows={acumulados} format={(n) => money.format(n)} />
        )}
        {mostrar("pastel") && (
          <Pastel title="Distribución de ventas por día" rows={diarios} format={(n) => money.format(n)}
            detail="Participación de cada día en el total consultado." />
        )}
        {mostrar("dona") && (
          <Pastel title="Distribución de ventas por semana" rows={semanales} format={(n) => money.format(n)}
            dona etiquetaOtros="Otras semanas"
            detail="Semanas de lunes a domingo; solo se suman los días del período consultado." />
        )}
      </div>
      <section className={card}>
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-800">
          <FaTable className="text-teal-700" aria-hidden="true" /> Detalle por día
        </h2>
        <div className="mt-4 max-h-[480px] overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="sticky top-0 bg-slate-100 text-slate-600">
              <tr><th className="px-3 py-3">Fecha</th><th className="px-3 py-3 text-right">Total</th><th className="px-3 py-3 text-right">Acumulado</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {datos.map((d) => (
                <tr key={d.dia} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-3 py-3">{fechaVisible(d.dia)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{money.format(d.total)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{money.format(d.acumulado)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-teal-50 font-bold text-teal-800">
              <tr><td className="px-3 py-3">Total</td><td className="px-3 py-3 text-right">{money.format(total)}</td><td /></tr>
            </tfoot>
          </table>
        </div>
      </section>
    </>
  );
}

// 5. Página principal: sesión, filtros, consulta y renderizado.
function ReporteGraficas() {
  const navigate = useNavigate();
  const usuario = sesion();
  const idAgencia = usuario?.usuarioAgenciaid;
  const usuarioNombreComercial = usuario?.usuarioNombreComercial;
  const [f1, setF1] = useState(hoy);
  const [f2, setF2] = useState(hoy);
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState("");
  const consultando = useRef(false);
  const filtroActual = [f1, f2, idAgencia].join("|");
  const vigente = resultado?.filtro === filtroActual;
  const datos = vigente ? resultado.datos : [];
  const hayCambios = resultado && !vigente;
 

  async function generarReporte(event) {
    event.preventDefault();
    // Prevenir dos solicitudes simultáneas, incluso antes del siguiente render.
    if (consultando.current) return;
    if (!usuario || idAgencia === undefined || idAgencia === null || idAgencia === "") {
      await Swal.fire("Sesión no disponible", "Vuelve a iniciar sesión.", "warning");
      navigate("/login");
      return;
    }
    if (!fechaValida(f1) || !fechaValida(f2) || f1 > f2) {
      await Swal.fire("Verifica las fechas", "La fecha inicial no puede ser posterior a la final.", "warning");
      return;
    }
    // Se consulta únicamente la facturación de la agencia autenticada.
    consultando.current = true;
    setLoading(true);
    setError("");
    setResultado(null);
    try {
      const response = await serviceFactura.GraficasFacturacion(f1, f2, idAgencia);
      const filas = normalizarFacturacion(response);
      setResultado({ filtro: filtroActual, datos: filas });
      if (!filas.length) {
        await Swal.fire("Sin registros", "No existen registros para el período solicitado.", "info");
      }
    } catch (err) {
      const msg = typeof err.response?.data === "string" ? err.response.data
        : typeof err.response?.data?.message === "string" ? err.response.data.message
        : err.message || "No se pudo consultar el reporte.";
      setError(msg);
      await Swal.fire("Error al generar el reporte", msg, "error");
    } finally {
      consultando.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      {/* Navegación oscura, igual al estilo de facturación de QSoft. */}
      <nav className="flex min-h-16 flex-wrap items-center justify-between gap-3 bg-[#142234] px-4 py-3 text-white sm:px-6">
        <div className="flex items-center gap-2 text-sm font-semibold sm:text-base uppercase">
          <FaChartBar aria-hidden="true" /> Reportes gráficos de facturación
        </div>
        <div className="flex items-center gap-3">
          
          <button type="button" onClick={() => navigate("/dashboard")}
            className={button + " bg-slate-700 text-white hover:bg-slate-600"}>
            <FaArrowLeft aria-hidden="true" /> Menú principal
          </button>
        </div>
      </nav>
      <main className="mx-auto w-full max-w-[1800px] space-y-4 p-3 sm:p-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl uppercase">Análisis de ventas</h1>
          
        </div>

        {/* Formulario adaptativo: fechas y consulta. */}
        <form className={card + " grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.5fr_auto]"} onSubmit={generarReporte}>
          <label className="text-xs font-semibold text-slate-600">
            Desde
            <input required type="date" value={f1} max={f2 || undefined} disabled={loading}
              onChange={(e) => { setF1(e.target.value); setError(""); }} className={field + " mt-1"} />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Hasta
            <input required type="date" value={f2} min={f1 || undefined} disabled={loading}
              onChange={(e) => { setF2(e.target.value); setError(""); }} className={field + " mt-1"} />
          </label>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
           <BsBarChartSteps /> <span className="font-semibold uppercase">{ usuarioNombreComercial ?? "No disponible"}</span>
          </div>
          <button type="submit" disabled={loading} className={button + " bg-teal-700 text-white hover:bg-teal-800"}>
            <FaSearch aria-hidden="true" /> {loading ? "Consultando..." : "Consultar"}
          </button>
        </form>

        {/* Estados de carga, error, filtros modificados y resultado. */}
        <div aria-live="polite">
          {loading ? (
            <div className={card + " flex min-h-[230px] flex-col items-center justify-center gap-3"}>
              <Spinner /><p className="text-sm text-slate-500">Generando reporte, espera por favor...</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">{error}</div>
          ) : hayCambios ? (
            <div className={card + " text-sm text-slate-600"}>Los filtros cambiaron. Presiona Consultar para actualizar la gráfica.</div>
          ) : !datos.length ? <EstadoVacio consulted={vigente} /> : (
            <div className="space-y-4">
              <p className="text-xs font-medium text-slate-500">
                Período: {fechaVisible(f1)} – {fechaVisible(f2)}
              </p>
              <FacturacionDiaria key={resultado.filtro} datos={datos} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default ReporteGraficas;
