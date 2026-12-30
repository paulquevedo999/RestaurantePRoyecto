// QSoft | Mantenimiento de artículos.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { FaBoxes, FaPlus, FaSearch, FaSyncAlt, FaEdit, FaClipboardList, FaSlidersH, FaSave, FaTimes, FaExclamationTriangle } from "react-icons/fa";
import Swal from "sweetalert2";
import { card, input, button, primary, texto, numero, medidaNombre, formaArticulo, validarArticulo, payloadArticulo,
  listaArticulos, useConsulta, Carga, Vacio, ErrorConsulta, Indicador, Stock, IconButton, Campo, Paginador, Modal } from "./inventarioUI";

function Formulario({ base, medidas, busy, onClose, onSave }) {
  const nuevo = !base;
  const original = formaArticulo(base);
  const [form,setForm] = useState(original);
  const dirty = Object.keys(original).some(k=>form[k]!==original[k]);
  const cambiar = (k,v)=>setForm(f=>({...f,[k]:v}));
  async function cerrar() {
    if(busy)return;
    if(dirty){
      const r=await Swal.fire({title:"¿Descartar los cambios?",icon:"question",showCancelButton:true,confirmButtonText:"Descartar",cancelButtonText:"Continuar"});
      if(!r.isConfirmed)return;
    }
    onClose();
  }
  async function guardar(e) {
    e.preventDefault();
    if(busy)return;
    const error=validarArticulo(form,medidas,nuevo);
    if(error){await Swal.fire("Revisa el formulario",error,"warning");return;}
    if(!nuevo&&!dirty)return;
    await onSave(payloadArticulo(form,medidas,nuevo),base);
  }
  return <Modal titulo={nuevo?"Nuevo artículo":"Editar artículo"} subtitulo={base?.nombre} busy={busy} onClose={cerrar}>
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={guardar} noValidate>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Campo label="Código" value={form.codigo} onChange={e=>cambiar("codigo",e.target.value)} disabled={busy} />
          <Campo label="Nombre" value={form.nombre} onChange={e=>cambiar("nombre",e.target.value)} disabled={busy} required />
          <div className="sm:col-span-2"><Campo label="Descripción" required><textarea className={input} rows={3} value={form.descripcion} disabled={busy} onChange={e=>cambiar("descripcion",e.target.value)} /></Campo></div>
          <Campo label="Unidad de medida" required><select className={input} value={form.medida} onChange={e=>cambiar("medida",e.target.value)} disabled={busy}><option value="">Seleccione...</option>{medidas.map(m=><option key={m.id} value={texto(m.id)}>{m.nombre}</option>)}</select></Campo>
          {nuevo ? <Campo label="Stock inicial" type="number" min="0" step="any" value={form.stock} onChange={e=>cambiar("stock",e.target.value)} disabled={busy} required /> : <div><p className="mb-1 text-xs font-semibold text-slate-600">Stock actual</p><div className="flex min-h-11 items-center rounded-lg bg-slate-100 px-3"><Stock value={base.stock} unidad={medidaNombre(base,medidas)} /></div></div>}
        </div>
        {!nuevo && <p className="rounded-lg bg-slate-100 p-3 text-xs text-slate-600">La edición no modifica las existencias. Utiliza Ajustes de inventario para ingresos y egresos.</p>}
      </div>
      <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 p-3 sm:p-4"><button className={button} onClick={cerrar} type="button" disabled={busy}>Cancelar</button><button className={primary} type="submit" disabled={busy||(!nuevo&&!dirty)}><FaSave /> {busy?"Guardando...":"Guardar artículo"}</button></footer>
    </form>
  </Modal>;
}

export default function Articulos({ sesion, servicio, medidas, cargandoMedidas, errorMedidas, refrescarMedidas, busy, empezar, terminar, onKardex, onAjuste }) {
  const {lista,cargando,error,ejecutar}=useConsulta();
  const [q,setQ]=useState("");
  const [pag,setPag]=useState(1);
  const [porPagina,setPorPagina]=useState(10);
  const [editor,setEditor]=useState(null);
  const criterio=useRef("");
  const cargar=useCallback(async(termino="")=>{
    criterio.current=termino;
    setPag(1);
    return ejecutar(async()=>listaArticulos(termino?await servicio.localizaArticulo(sesion.agenciaId,termino):await servicio.ListarArticulos(sesion.agenciaId)),"No se pudo consultar el listado de artículos.");
  },[ejecutar,servicio,sesion.agenciaId]);
  useEffect(()=>{cargar();},[cargar]);
  async function buscar(e) {
    e.preventDefault();
    const v=q.trim().toUpperCase();
    if(v && v.length<2){await Swal.fire("Buscar artículo","Escribe al menos dos caracteres.","info");return;}
    cargar(v);
  }
  async function guardar(payload,base) {
    if(!empezar("articulo"))return;
    let enviado=false;
    try{
      // Evita editar un artículo que ya no pertenezca a los resultados de la agencia.
      if(base){
        const listaFresca=listaArticulos(await servicio.ListarArticulos(sesion.agenciaId));
        const fresco=listaFresca.find(a=>texto(a.id)===texto(base.id));
        if(!fresco)throw new Error("NO_EXISTE");
        const orig=formaArticulo(base), actual=formaArticulo(fresco);
        const campos=["codigo","nombre","descripcion","medida"];
        const comparable=(k,v)=>k==="medida"?texto(v):texto(v).trim().toUpperCase();
        const cambio=campos.filter(k=>comparable(k,payload[k])!==comparable(k,orig[k]));
        if(cambio.some(k=>texto(actual[k])!==texto(orig[k]))) throw new Error("CONFLICTO");
        // Preserva datos que no se editaron, sin enviar el stock.
        for(const k of campos) if(!cambio.includes(k))payload[k]=k==="medida"?(medidas.find(m=>texto(m.id)===actual.medida)?.id ?? actual.medida):actual[k];
        enviado=true;
        await servicio.EditaArticulo(payload,base.id);
      }else{
        enviado=true;
        await servicio.NuevoArticulo(payload,sesion.agenciaId,sesion.usuarioId);
      }
      setEditor(null);setQ("");
      const actual=await cargar();
      await Swal.fire("Artículo guardado",actual!==null?"El listado se actualizó.":"Recarga la lista para confirmar el registro.",actual!==null?"success":"warning");
    }catch(e){
      if(enviado){setEditor(null);await cargar(criterio.current);await Swal.fire("No se pudo confirmar el guardado","Revisa el listado antes de repetir la operación.","warning");}
      else if(e.message==="CONFLICTO"||e.message==="NO_EXISTE"){setEditor(null);await cargar(criterio.current);await Swal.fire("Artículo actualizado","La información cambió. Consulta nuevamente el registro.","warning");}
      else await Swal.fire("No se guardaron cambios","Comprueba la información y los permisos.","warning");
    }finally{terminar();}
  }
  const actual=Math.min(pag,Math.max(1,Math.ceil(lista.length/porPagina)));
  const visibles=lista.slice((actual-1)*porPagina,actual*porPagina);
  const sinStock=lista.filter(a=>numero(a.stock)!=null&&numero(a.stock)<=0).length;
  const desconocido=lista.filter(a=>numero(a.stock)==null).length;
  const bloquearEdicion=busy||cargando||cargandoMedidas||!!errorMedidas||!medidas.length;
  const acciones=a=><div className="flex flex-wrap gap-1.5"><IconButton Icon={FaEdit} title="Editar artículo" clase="text-amber-600" disabled={bloquearEdicion} onClick={()=>setEditor({base:a})} /><IconButton Icon={FaClipboardList} title="Consultar Kardex" clase="text-blue-700" disabled={busy} onClick={()=>onKardex(a)} /><IconButton Icon={FaSlidersH} title="Ajustar existencias" clase="text-violet-700" disabled={busy} onClick={()=>onAjuste(a)} /></div>;
  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold tracking-tight text-slate-900">Artículos</h2><p className="mt-1 text-sm text-slate-500">Existencias de la agencia</p></div><div className="flex flex-wrap gap-2"><button className={button} type="button" disabled={busy||cargando} onClick={()=>cargar(criterio.current)}><FaSyncAlt /> Recargar</button><button className={primary} type="button" disabled={bloquearEdicion} onClick={()=>setEditor({base:null})}><FaPlus /> Nuevo artículo</button></div></header>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><Indicador Icon={FaBoxes} label="Artículos consultados" value={cargando||error?"—":lista.length} tone="blue" /><Indicador Icon={FaExclamationTriangle} label="Stock cero o negativo" value={cargando||error?"—":sinStock} tone="amber" /><Indicador Icon={FaBoxes} label="Stock no informado" value={cargando||error?"—":desconocido} tone="slate" /></div>
    {(errorMedidas||(!cargandoMedidas&&!medidas.length))&&<div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><span>{errorMedidas||"No existen unidades de medida. Crea una medida antes de añadir artículos."}</span><button type="button" className={button} disabled={busy||cargandoMedidas} onClick={refrescarMedidas}>Recargar medidas</button></div>}
    <section className={card+" overflow-hidden"}>
      <form className="flex flex-wrap items-end gap-2 border-b border-slate-200 p-3 sm:p-4" onSubmit={buscar}>
        <label className="min-w-[180px] flex-1"><span className="mb-1 block text-xs font-semibold text-slate-600">Localizar artículos</span><input className={input} value={q} onChange={e=>setQ(e.target.value)} placeholder="Código o nombre" disabled={busy} /></label>
        <button className={primary} type="submit" disabled={busy||cargando}><FaSearch /> Buscar</button><button className={button} type="button" disabled={busy||cargando} onClick={()=>{setQ("");cargar();}}><FaTimes /> Ver todos</button>
      </form>
      {cargando?<Carga />:error?<ErrorConsulta error={error} reintentar={()=>cargar(criterio.current)} />:!lista.length?<Vacio titulo="No se encontraron artículos" />:<>
        <div className="hidden overflow-x-auto lg:block"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-100 text-xs uppercase text-slate-600"><tr>{["Código","Artículo","Descripción","Medida","Existencias","Acciones"].map(h=><th key={h} className="px-4 py-3" scope="col">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{visibles.map(a=><tr key={a.id} className="hover:bg-slate-50"><td className="px-4 py-3 font-mono text-xs">{a.codigo||"—"}</td><td className="max-w-[260px] break-words px-4 py-3 font-bold">{a.nombre}</td><td className="max-w-[320px] break-words px-4 py-3 text-slate-600">{a.descripcion||"—"}</td><td className="px-4 py-3">{medidaNombre(a,medidas)}</td><td className="px-4 py-3"><Stock value={a.stock} /></td><td className="px-4 py-3">{acciones(a)}</td></tr>)}</tbody></table></div>
        <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:hidden">{visibles.map(a=><article key={a.id} className={card+" space-y-3 p-4"}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-bold">{a.nombre}</h3><p className="mt-1 break-words text-xs text-slate-500">{a.codigo||"Sin código"}</p></div><Stock value={a.stock} unidad={medidaNombre(a,medidas)} /></div><p className="break-words text-sm text-slate-600">{a.descripcion||"—"}</p><div className="border-t border-slate-200 pt-3">{acciones(a)}</div></article>)}</div>
      </>}
      {!error&&!cargando&&<Paginador total={lista.length} pagina={actual} porPagina={porPagina} onPage={setPag} onSize={n=>{setPorPagina(n);setPag(1);}} />}
    </section>
    {editor&&<Formulario key={editor.base?.id??"nuevo"} base={editor.base} medidas={medidas} busy={busy} onClose={()=>setEditor(null)} onSave={guardar} />}
  </div>;
}
