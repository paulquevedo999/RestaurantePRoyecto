// QSoft | Ajuste de inventario. Mismo body y tipo codificado de Angular.
import React,{useEffect,useState} from "react";
import {FaArrowUp,FaArrowDown,FaSlidersH,FaCheck,FaClipboardList,FaSyncAlt} from "react-icons/fa";
import Swal from "sweetalert2";
import {card,input,button,primary,texto,numero,cantidadVista,medidaNombre,medidaId,listaArticulos,validarAjuste,stockEstimado,SelectorArticulo,Stock,Vacio} from "./inventarioUI";

export default function AjusteInventario({sesion,servicio,seleccionado,onSelect,medidas,busy,empezar,terminar,onKardex}){
  const [tipo,setTipo]=useState("0");
  const [cantidad,setCantidad]=useState("");
  const id=seleccionado?.id;
  useEffect(()=>{setTipo("0");setCantidad("");},[id]);
  const estimado=stockEstimado(seleccionado?.stock,tipo,cantidad);
  const unidad=medidaNombre(seleccionado,medidas);
  async function stockReal(){
    const articulos=listaArticulos(await servicio.ListarArticulos(sesion.agenciaId));
    return articulos.find(a=>texto(a.id)===texto(id));
  }
  async function recargarStock(){
    if(!seleccionado||!empezar("ajuste"))return;
    try{
      const fresco=await stockReal();
      if(!fresco){onSelect(null);await Swal.fire("Artículo no disponible","Vuelve a buscarlo en la agencia.","warning");}
      else onSelect(fresco);
    }catch{await Swal.fire("No se pudo actualizar el stock","Reintenta la consulta.","warning");}
    finally{terminar();}
  }
  async function realizar(e){
    e.preventDefault();
    if(!seleccionado||busy)return;
    const error=validarAjuste(tipo,cantidad);
    if(error){await Swal.fire("Revisa el ajuste",error,"warning");return;}
    if(!empezar("ajuste"))return;
    let enviado=false;
    try{
      // Consulta fresca para presentar el saldo real y conservar el objeto
      // completo que Angular envía al endpoint de ajuste.
      const fresco=await stockReal();
      if(!fresco){onSelect(null);await Swal.fire("Artículo no disponible","No se encontró el artículo en esta agencia.","warning");return;}
      if(numero(fresco.stock)!==numero(seleccionado.stock)||texto(medidaId(fresco))!==texto(medidaId(seleccionado))){
        onSelect(fresco);
        await Swal.fire("Las existencias o medida cambiaron","Revisa el artículo actualizado y confirma nuevamente el ajuste.","info");return;
      }
      const movimiento=tipo==="1"?"INGRESO (+)":"EGRESO (−)";
      const proyeccion=stockEstimado(fresco.stock,tipo,cantidad);
      const textoConfirmacion=movimiento+" de "+cantidadVista(cantidad)+" "+medidaNombre(fresco,medidas)+" para "+fresco.nombre+(proyeccion==null?".":". Stock estimado: "+cantidadVista(proyeccion)+".")+(proyeccion!=null&&proyeccion<0?" El saldo estimado será negativo; el backend decidirá si permite la operación.":"");
      const r=await Swal.fire({title:"¿Confirmar ajuste de inventario?",text:textoConfirmacion,icon:"warning",showCancelButton:true,confirmButtonText:"Realizar ajuste",cancelButtonText:"Cancelar",confirmButtonColor:tipo==="1"?"#0f766e":"#b45309"});
      if(!r.isConfirmed)return;
      enviado=true;
      // Respeta exactamente el formato: artículo completo, btoa(1/2), usuario, cantidad.
      const respuesta=await servicio.ajusteStock(fresco,btoa(tipo),sesion.usuarioId,cantidad.trim());
      setTipo("0");setCantidad("");
      let actualizado;
      try{actualizado=await stockReal();}catch{actualizado=null;}
      onSelect(actualizado||null);
      const mensaje=typeof respuesta==="string"?respuesta:"Solicitud de ajuste procesada.";
      await Swal.fire(actualizado?"Respuesta del servidor":"Operación enviada",actualizado?mensaje:mensaje+" No se pudo consultar el stock; revisa el Kardex antes de efectuar otro ajuste.",actualizado?"success":"warning");
    }catch{
      if(enviado){
        // Una desconexión puede ocurrir después de guardar. No reenviar
        // automáticamente el ajuste ni dejar el importe listo para repetirlo.
        setCantidad("");setTipo("0");onSelect(null);
        await Swal.fire("No se pudo confirmar el ajuste","Consulta primero las existencias y el Kardex para evitar duplicar el movimiento.","warning");
      }else await Swal.fire("No se realizó el ajuste","No fue posible verificar el artículo. Reintenta la consulta.","warning");
    }finally{terminar();}
  }
  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold tracking-tight text-slate-900">Ajustes de inventario</h2><p className="mt-1 text-sm text-slate-500">Ingresos y egresos de existencias</p></div></header>
    <SelectorArticulo sesion={sesion} servicio={servicio} seleccionado={seleccionado} onSelect={onSelect} medidas={medidas} busy={busy} />
    {!seleccionado?<div className={card}><Vacio titulo="Selecciona un artículo" detalle="Busca un artículo para registrar un ingreso o egreso de inventario." /></div>:
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className={card+" overflow-hidden"}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4"><div className="min-w-0"><p className="text-xs font-semibold text-teal-700">{seleccionado.codigo||"Artículo seleccionado"}</p><h3 className="mt-1 break-words text-lg font-bold">{seleccionado.nombre}</h3><p className="mt-1 break-words text-sm text-slate-500">{seleccionado.descripcion}</p></div><button type="button" className={button} disabled={busy} onClick={recargarStock}><FaSyncAlt /> Actualizar stock</button></div>
          <form className="space-y-4 p-4 sm:p-5" onSubmit={realizar} noValidate>
            <fieldset disabled={busy} className="space-y-2"><legend className="text-sm font-bold text-slate-700">Tipo de movimiento</legend><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button type="button" onClick={()=>setTipo("1")} aria-pressed={tipo==="1"} className={"flex min-h-[90px] items-center justify-center gap-3 rounded-xl border-2 p-4 font-bold transition "+(tipo==="1"?"border-teal-600 bg-teal-50 text-teal-800":"border-slate-200 bg-white text-slate-600 hover:border-teal-300")}><FaArrowUp className="text-teal-700" /> Ingreso (+)</button>
              <button type="button" onClick={()=>setTipo("2")} aria-pressed={tipo==="2"} className={"flex min-h-[90px] items-center justify-center gap-3 rounded-xl border-2 p-4 font-bold transition "+(tipo==="2"?"border-amber-500 bg-amber-50 text-amber-800":"border-slate-200 bg-white text-slate-600 hover:border-amber-300")}><FaArrowDown className="text-amber-600" /> Egreso (−)</button>
            </div></fieldset>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label><span className="mb-1 block text-xs font-semibold text-slate-600">Cantidad a ajustar</span><input type="number" inputMode="decimal" min="0" step="any" className={input} value={cantidad} onChange={e=>setCantidad(e.target.value)} disabled={busy} placeholder="0" /></label><label><span className="mb-1 block text-xs font-semibold text-slate-600">Unidad de medida</span><input className={input+" bg-slate-100"} readOnly value={unidad} /></label></div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4"><button type="button" className={button} disabled={busy} onClick={()=>{setTipo("0");setCantidad("");}}>Limpiar</button><button type="submit" className={primary} disabled={busy||!!validarAjuste(tipo,cantidad)}><FaCheck /> {busy?"Procesando...":"Realizar ajuste"}</button></div>
          </form>
        </section>
        <aside className={card+" self-start p-4 sm:p-5"}>
          <h3 className="flex items-center gap-2 text-sm font-bold"><FaSlidersH className="text-violet-700" /> Resumen del movimiento</h3>
          <dl className="mt-4 space-y-3 text-sm"><div className="flex items-center justify-between gap-2"><dt className="text-slate-600">Stock actual</dt><dd><Stock value={seleccionado.stock} unidad={unidad} /></dd></div><div className="flex items-center justify-between gap-2"><dt className="text-slate-600">Movimiento</dt><dd className={"font-bold "+(tipo==="2"?"text-amber-700":"text-teal-700")}>{tipo==="1"?"+":tipo==="2"?"−":""}{tipo==="0"||numero(cantidad)==null?"—":cantidadVista(cantidad)}</dd></div><div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4"><dt className="font-bold">Stock estimado</dt><dd className={"text-xl font-bold tabular-nums "+(estimado!=null&&estimado<0?"text-red-700":"text-teal-700")}>{cantidadVista(estimado)}</dd></div></dl>
          {estimado!=null&&estimado<0&&<p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">El saldo podría quedar negativo. El backend valida si puede realizarse.</p>}
          <p className="mt-3 text-xs text-slate-500">El saldo definitivo lo calcula el servidor.</p>
          <button type="button" className={button+" mt-4 w-full"} onClick={()=>onKardex(seleccionado)} disabled={busy}><FaClipboardList className="text-blue-700" /> Consultar Kardex</button>
        </aside>
      </div>}
  </div>;
}
