// QSoft | Mantenimiento de unidades de medida.
import React,{ useCallback,useEffect,useState } from "react";
import { FaRuler,FaPlus,FaSyncAlt,FaSearch,FaEdit,FaSave } from "react-icons/fa";
import Swal from "sweetalert2";
import { card,input,button,primary,texto,normalizar,listaMedidas,useConsulta,Carga,Vacio,ErrorConsulta,Indicador,IconButton,Campo,Paginador,Modal } from "./inventarioUI";

function FormMedida({base,busy,onClose,onSave}){
  const [nombre,setNombre]=useState(texto(base?.nombre));
  const dirty=nombre!==texto(base?.nombre);
  async function cerrar(){
    if(busy)return;
    if(dirty){
      const r=await Swal.fire({title:"¿Descartar los cambios?",icon:"question",showCancelButton:true,confirmButtonText:"Descartar",cancelButtonText:"Continuar"});
      if(!r.isConfirmed)return;
    }
    onClose();
  }
  async function guardar(e){
    e.preventDefault();
    if(busy)return;
    if(!nombre.trim()){await Swal.fire("Ingresa el nombre de la medida","","warning");return;}
    if(base&&!dirty)return;
    await onSave({id:base?.id??0,nombre:nombre.trim().toUpperCase()},base);
  }
  return <Modal titulo={base?"Editar unidad de medida":"Nueva unidad de medida"} onClose={cerrar} busy={busy} ancho="max-w-lg"><form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col"><div className="p-4 sm:p-6"><Campo label="Nombre de la medida" required value={nombre} disabled={busy} onChange={e=>setNombre(e.target.value)} placeholder="Ej. UNIDAD" /></div><footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 p-4"><button type="button" className={button} onClick={cerrar} disabled={busy}>Cancelar</button><button type="submit" className={primary} disabled={busy||(!dirty&&!!base)}><FaSave /> {busy?"Guardando...":"Guardar"}</button></footer></form></Modal>;
}
export default function Medidas({servicio,busy,empezar,terminar,onMedidasActualizadas}){
  const {lista,cargando,error,ejecutar}=useConsulta();
  const [q,setQ]=useState("");
  const [pag,setPag]=useState(1),[porPagina,setPorPagina]=useState(10);
  const [editor,setEditor]=useState(null);
  const cargar=useCallback(()=>ejecutar(async()=>listaMedidas(await servicio.get()),"No se pudieron listar las unidades de medida."),[ejecutar,servicio]);
  useEffect(()=>{cargar();},[cargar]);
  async function guardar(datos,base){
    if(!empezar("medida"))return;
    let enviado=false;
    try{
      if(base){
        const frescas=listaMedidas(await servicio.get());
        const actual=frescas.find(m=>texto(m.id)===texto(base.id));
        if(!actual||texto(actual.nombre)!==texto(base.nombre))throw new Error("CONFLICTO");
      }
      enviado=true;
      if(base)await servicio.put(datos,base.id);
      else await servicio.post(datos);
      setEditor(null);setQ("");setPag(1);
      const actualizado=await cargar();
      const selector=await onMedidasActualizadas();
      await Swal.fire("Medida guardada",actualizado!==null&&selector!==null?"Se actualizaron las unidades de medida.":"Recarga las medidas para comprobar los datos.",actualizado!==null&&selector!==null?"success":"warning");
    }catch(e){
      if(enviado){setEditor(null);await cargar();await onMedidasActualizadas();await Swal.fire("No se pudo confirmar el guardado","Comprueba el listado antes de repetir la operación.","warning");}
      else if(e.message==="CONFLICTO"){setEditor(null);await cargar();await Swal.fire("La medida cambió","Consulta nuevamente el registro.","warning");}
      else await Swal.fire("No se guardaron cambios","Vuelve a consultar las medidas.","warning");
    }finally{terminar();}
  }
  const filtradas=lista.filter(m=>normalizar(m.nombre).includes(normalizar(q)));
  const actual=Math.min(pag,Math.max(1,Math.ceil(filtradas.length/porPagina)));
  const visibles=filtradas.slice((actual-1)*porPagina,actual*porPagina);
  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold tracking-tight text-slate-900">Unidades de medida</h2><p className="mt-1 text-sm text-slate-500">Catálogo de medidas utilizado por los artículos</p></div><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={busy||cargando} onClick={cargar}><FaSyncAlt /> Recargar</button><button type="button" className={primary} disabled={busy||cargando} onClick={()=>setEditor({base:null})}><FaPlus /> Nueva medida</button></div></header>
    <div className="max-w-sm"><Indicador Icon={FaRuler} label="Medidas registradas" value={cargando||error?"—":lista.length} /></div>
    <section className={card+" overflow-hidden"}>
      <div className="border-b border-slate-200 p-4"><label className="block max-w-xl"><span className="mb-1 block text-xs font-semibold text-slate-600">Buscar medida</span><div className="relative"><FaSearch className="absolute left-3 top-3.5 text-slate-400" /><input className={input+" pl-9"} value={q} onChange={e=>{setQ(e.target.value);setPag(1);}} placeholder="Nombre de la unidad" /></div></label></div>
      {cargando?<Carga />:error?<ErrorConsulta error={error} reintentar={cargar} />:!filtradas.length?<Vacio titulo="Sin medidas registradas" />:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-100 text-xs uppercase text-slate-600"><tr><th scope="col" className="px-4 py-3">ID</th><th scope="col" className="px-4 py-3">Unidad de medida</th><th scope="col" className="px-4 py-3 text-right">Acciones</th></tr></thead><tbody className="divide-y divide-slate-100">{visibles.map(m=><tr key={m.id} className="hover:bg-slate-50"><td className="px-4 py-3 text-slate-500">{m.id}</td><td className="break-words px-4 py-3 font-semibold">{m.nombre}</td><td className="px-4 py-3 text-right"><IconButton Icon={FaEdit} clase="text-amber-600" title="Editar medida" disabled={busy} onClick={()=>setEditor({base:m})} /></td></tr>)}</tbody></table></div>}
      {!cargando&&!error&&<Paginador total={filtradas.length} pagina={actual} porPagina={porPagina} onPage={setPag} onSize={n=>{setPorPagina(n);setPag(1);}} />}
    </section>
    {editor&&<FormMedida key={editor.base?.id??"nueva"} base={editor.base} busy={busy} onClose={()=>setEditor(null)} onSave={guardar} />}
  </div>;
}
