// QSoft | Kardex paginado según el contrato Angular: páginas desde 1.
// No se ha proporcionado el modelo de Kardex; las columnas se generan solo
// a partir de los campos reales que devuelve el API.
import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import {FaClipboardList,FaSyncAlt,FaChevronDown,FaSlidersH} from "react-icons/fa";
import {card,button,primary,texto,medidaNombre,listaRespuesta,numero,SelectorArticulo,Stock,Carga,Vacio,ErrorConsulta,Indicador} from "./inventarioUI";

const sensible = /password|contras[eé]na|(^|_)pass($|_)|token|secret|firma|certificado|clave|avatar|base64|hash/i;
const esEscalar = v => v == null || ["string","number","boolean"].includes(typeof v);
export function movimientoVisible(raw){
  const salida={};
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return salida;
  for(const [k,v] of Object.entries(raw)){
    if(sensible.test(k)||["__proto__","constructor","prototype"].includes(k))continue;
    if(esEscalar(v)){salida[k]=v;continue;}
    // No mostrar objetos completos (por ejemplo usuarios con credenciales).
    if(v&&typeof v==="object"&&!Array.isArray(v)&&/usuario|articulo|medida|producto/i.test(k)){
      salida[k]=[v.nombre,v.apellido].filter(Boolean).map(x=>esEscalar(x)?texto(x):"").join(" ")||texto(esEscalar(v.codigo)?v.codigo:"")||texto(esEscalar(v.id)?v.id:"");
    }
  }
  return salida;
}
const prioridad=["fecha","createdat","tipo","movimiento","tipomovimiento","concepto","descripcion","detalle","ingreso","entrada","egreso","salida","cantidad","stockanterior","saldoanterior","stock","saldo","stockfinal","usuario","id"];
export function columnasKardex(rows){
  const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];
  const orden=k=>{const x=prioridad.indexOf(k.toLowerCase().replace(/[_\s]/g,""));return x<0?prioridad.length:x;};
  return keys.sort((a,b)=>orden(a)-orden(b));
}
export function etiquetaKardex(k){
  const aliases={createdAt:"Fecha de registro",updatedAt:"Última actualización"};
  return aliases[k]||k.replace(/([a-záéíóú0-9])([A-Z])/g,"$1 $2").replace(/_/g," ").replace(/^./,x=>x.toUpperCase());
}
export function valorKardex(k,v){
  if(v==null||v==="")return "—";
  if(typeof v==="boolean")return v?"Sí":"No";
  if(/(^fecha|createdAt|updatedAt)/i.test(k)&&typeof v==="string"&&/^\d{4}-\d{2}-\d{2}/.test(v)){
    const d=new Date(v);
    if(!Number.isNaN(d.getTime())){
      if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v;
      return new Intl.DateTimeFormat("es-EC",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Guayaquil"}).format(d);
    }
  }
  return texto(v);
}
export function mezclarMovimientos(prev,nuevos){
  const ids=new Set(prev.filter(r=>r.id!=null).map(r=>texto(r.id)));
  const agregar=[];
  for(const row of nuevos){
    if(row.id!=null){
      const key=texto(row.id);
      if(ids.has(key))continue;
      ids.add(key);
    }
    agregar.push(row);
  }
  return [...prev,...agregar];
}
function firmaPagina(rows){
  return JSON.stringify(rows.map(r=>Object.keys(r).sort().map(k=>[k,r[k]])));
}
function Celda({campo,valor}){
  const t=valorKardex(campo,valor);
  if(/tipo|movimiento/i.test(campo)&&typeof valor==="string"){
    if(/INGRESO|ENTRADA/i.test(valor)&&!/EGRESO|SALIDA/i.test(valor))return <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">{t}</span>;
    if(/EGRESO|SALIDA/i.test(valor)&&!/INGRESO|ENTRADA/i.test(valor))return <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{t}</span>;
  }
  return <span className="break-words">{t}</span>;
}

export default function Kardex({sesion,servicio,seleccionado,onSelect,medidas,busy,onAjuste}){
  const [estado,setEstado]=useState({rows:[],pagina:0,cargando:false,error:"",mas:false});
  const control=useRef({version:0,pendiente:false,rows:[],ultimaFirma:null,pagina:0});
  const id=seleccionado?.id;
  const cargarPagina=useCallback(async(idarticulo,pagina)=>{
    if(idarticulo==null||texto(idarticulo)==="")return;
    const c=control.current;
    if(c.pendiente)return;
    const version=++c.version;
    c.pendiente=true;
    setEstado(prev=>({...prev,cargando:true,error:""}));
    try{
      const respuesta=await servicio.kardex(idarticulo,pagina);
      const datos=listaRespuesta(respuesta,["kardex","movimientos","Kardex"]).filter(r=>r&&typeof r==="object").map(movimientoVisible);
      if(version!==c.version)return;
      const firma=firmaPagina(datos);
      const repetida=pagina>1&&firma===c.ultimaFirma;
      const filas=repetida?c.rows:mezclarMovimientos(pagina===1?[]:c.rows,datos);
      const nuevas=filas.length-(pagina===1?0:c.rows.length);
      c.rows=filas;c.ultimaFirma=firma;c.pagina=pagina;
      setEstado({rows:filas,pagina,cargando:false,error:"",mas:datos.length>0&&!repetida&&nuevas>0});
    }catch{
      if(version===c.version)setEstado(prev=>({...prev,cargando:false,error:"No se pudo consultar el Kardex. Reintenta la misma página."}));
    }finally{if(version===c.version)c.pendiente=false;}
  },[servicio]);
  const reiniciar=useCallback((idarticulo)=>{
    const c=control.current;
    c.version++;c.pendiente=false;c.rows=[];c.ultimaFirma=null;c.pagina=0;
    setEstado({rows:[],pagina:0,cargando:false,error:"",mas:false});
    if(idarticulo!=null&&texto(idarticulo)!=="")cargarPagina(idarticulo,1);
  },[cargarPagina]);
  useEffect(()=>{
    const c=control.current;
    reiniciar(id);
    return()=>{c.version++;c.pendiente=false;};
  },[id,reiniciar]);
  const cols=useMemo(()=>columnasKardex(estado.rows),[estado.rows]);
  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold tracking-tight text-slate-900">Kardex</h2><p className="mt-1 text-sm text-slate-500">Historial de movimientos por artículo</p></div><button type="button" className={button} disabled={busy||estado.cargando||!seleccionado} onClick={()=>reiniciar(id)}><FaSyncAlt /> Recargar</button></header>
    <SelectorArticulo sesion={sesion} servicio={servicio} seleccionado={seleccionado} onSelect={onSelect} medidas={medidas} busy={busy} />
    {seleccionado&&<div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_260px]">
      <div className={card+" flex flex-wrap items-center justify-between gap-3 p-4"}><div className="min-w-0"><p className="text-xs font-semibold text-slate-500">{seleccionado.codigo||"Artículo"}</p><h3 className="mt-1 break-words text-lg font-bold">{seleccionado.nombre}</h3><div className="mt-2"><Stock value={seleccionado.stock} unidad={medidaNombre(seleccionado,medidas)} /></div></div><button type="button" className={button} disabled={busy} onClick={()=>onAjuste(seleccionado)}><FaSlidersH className="text-violet-700" /> Ajustar stock</button></div>
      <Indicador Icon={FaClipboardList} label="Movimientos cargados" value={estado.cargando&&!estado.rows.length?"—":estado.rows.length} tone="blue" />
    </div>}
    <section className={card+" overflow-hidden"}>
      {!seleccionado?<Vacio titulo="Selecciona un artículo" detalle="Busca un artículo o consulta su Kardex desde el listado de inventario." />:
        <>
        {estado.rows.length>0&&<div className="max-h-[65vh] overflow-auto">
          <table className="min-w-full text-left text-sm"><thead className="sticky top-0 z-10 bg-slate-100 text-xs uppercase text-slate-600"><tr>{cols.map(k=><th key={k} scope="col" className="whitespace-nowrap px-4 py-3">{etiquetaKardex(k)}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{estado.rows.map((r,i)=><tr key={r.id!=null?"id-"+r.id:"fila-"+i} className="hover:bg-slate-50">{cols.map(k=><td key={k} className={"min-w-[100px] max-w-[260px] px-4 py-3 "+(numero(r[k])!==null?"tabular-nums":"")}><Celda campo={k} valor={r[k]} /></td>)}</tr>)}</tbody></table>
        </div>}
        {estado.cargando&&<Carga textoCarga="Consultando movimientos..." />}
        {estado.error&&<ErrorConsulta error={estado.error} reintentar={()=>cargarPagina(id,estado.pagina+1)} />}
        {!estado.cargando&&!estado.error&&!estado.rows.length&&<Vacio titulo="No existen movimientos" />}
        {!estado.cargando&&!estado.error&&estado.rows.length>0&&<footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-3 sm:p-4"><span className="text-xs text-slate-500">{estado.rows.length} movimientos · {estado.mas?"Página "+estado.pagina:"No hay más registros"}</span>{estado.mas&&<button type="button" className={primary} disabled={busy} onClick={()=>cargarPagina(id,estado.pagina+1)}><FaChevronDown /> Cargar más movimientos</button>}</footer>}
        </>}
    </section>
  </div>;
}
