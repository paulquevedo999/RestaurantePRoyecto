// QSoft | Módulo integrado de Inventario.
// Colocar los componentes hermanos e inventarioUI en src/pages/inventario.
import React,{useCallback,useEffect,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import {jwtDecode} from "jwt-decode";
import {FaArrowLeft,FaBoxes,FaRuler,FaClipboardList,FaSlidersH,FaExclamationTriangle} from "react-icons/fa";
import {serviceArticulos} from "../../services/ServiceArticulos";
import {serviceMedida} from "../../services/ServiceMedida";
import Articulos from "./Articulos";
import Medidas from "./Medidas";
import Kardex from "./Kardex";
import AjusteInventario from "./AjusteInventario";
import {card,button,texto,listaMedidas,useConsulta} from "./inventarioUI";

function leerSesion(){
  try{
    const token=localStorage.getItem("token");
    const d=token?jwtDecode(token):null;
    if(!d||d.usuarioId==null||d.usuarioAgenciaid==null)return null;
    return {usuarioId:d.usuarioId,agenciaId:d.usuarioAgenciaid,agenciaNombre:texto(d.usuarioNombreComercial||d.usuarioRazonSocial||d.UsuarioAgenciaSucursal)};
  }catch{return null;}
}
const tabs=[["articulos","Artículos",FaBoxes],["medidas","Medidas",FaRuler],["kardex","Kardex",FaClipboardList],["ajustes","Ajustes de inventario",FaSlidersH]];
function ModuloInventario({sesion,articulosApi,medidasApi}){
  const navigate=useNavigate();
  const [tab,setTab]=useState("articulos");
  const [ocupacion,setOcupacion]=useState("");
  const [seleccionado,setSeleccionado]=useState(null);
  const lock=useRef(false);
  const {lista:medidas,cargando:cargandoMedidas,error:errorMedidas,ejecutar}=useConsulta();
  const refrescarMedidas=useCallback(()=>ejecutar(async()=>listaMedidas(await articulosApi.conseguirMedidas()),"No se pudieron cargar las unidades de medida de artículos."),[ejecutar,articulosApi]);
  useEffect(()=>{refrescarMedidas();},[refrescarMedidas]);
  function empezar(tipo){if(lock.current)return false;lock.current=true;setOcupacion(tipo);return true;}
  function terminar(){lock.current=false;setOcupacion("");}
  const busy=!!ocupacion;
  function abrir(v,a){if(lock.current)return;setSeleccionado(a??null);setTab(v);}
  const irKardex=a=>abrir("kardex",a);
  const irAjuste=a=>abrir("ajustes",a);
  const comun={sesion,servicio:articulosApi,medidas,busy,empezar,terminar};
  return <div className="min-h-screen min-w-0 bg-slate-100 text-slate-800">
    <nav className="flex flex-wrap items-center justify-between gap-3 bg-[#142234] px-4 py-4 text-slate-100 sm:px-6"><h1 className="flex items-center gap-2 text-sm font-bold uppercase"><FaBoxes /> Módulo de inventario</h1><button type="button" onClick={()=>navigate("/dashboard")} disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20 disabled:opacity-50"><FaArrowLeft /> Menú principal</button></nav>
    <main className="mx-auto max-w-[1700px] space-y-4 p-3 sm:p-5">
      {sesion.agenciaNombre&&<p className="break-words text-xs font-semibold uppercase tracking-wide text-slate-500">{sesion.agenciaNombre}</p>}
      <div className={card+" grid grid-cols-2 gap-2 p-2 sm:flex sm:flex-wrap"} aria-label="Secciones de inventario">{tabs.map(([id,label,Icon])=><button type="button" key={id} aria-pressed={tab===id} disabled={busy} onClick={()=>{if(!lock.current)setTab(id);}} className={"inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition disabled:opacity-50 sm:px-4 sm:text-sm "+(tab===id?"bg-[#142234] text-white":"text-slate-700 hover:bg-slate-100")}><Icon className="shrink-0" />{label}</button>)}</div>
      {tab==="articulos"&&<Articulos {...comun} cargandoMedidas={cargandoMedidas} errorMedidas={errorMedidas} refrescarMedidas={refrescarMedidas} onKardex={irKardex} onAjuste={irAjuste} />}
      {tab==="medidas"&&<Medidas servicio={medidasApi} busy={busy} empezar={empezar} terminar={terminar} onMedidasActualizadas={refrescarMedidas} />}
      {tab==="kardex"&&<Kardex {...comun} seleccionado={seleccionado} onSelect={setSeleccionado} onAjuste={irAjuste} />}
      {tab==="ajustes"&&<AjusteInventario {...comun} seleccionado={seleccionado} onSelect={setSeleccionado} onKardex={irKardex} />}
    </main>
  </div>;
}
export default function Inventario({articulosApi=serviceArticulos,medidasApi=serviceMedida}={}){
  const navigate=useNavigate();
  const [sesion]=useState(leerSesion);
  if(!sesion)return <div className="flex min-h-[70vh] items-center justify-center bg-slate-100 p-4"><div className={card+" max-w-md space-y-4 p-6 text-center"}><FaExclamationTriangle className="mx-auto text-3xl text-amber-500" /><h2 className="font-bold">Sesión no disponible</h2><p className="text-sm text-slate-500">Inicia sesión para acceder al inventario de tu agencia.</p><button type="button" className={button} onClick={()=>navigate("/login")}><FaArrowLeft /> Iniciar sesión</button></div></div>;
  return <ModuloInventario key={sesion.agenciaId} sesion={sesion} articulosApi={articulosApi} medidasApi={medidasApi}/>;
}
