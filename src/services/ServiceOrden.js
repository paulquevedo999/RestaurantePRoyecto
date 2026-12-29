import api from "../api/axios";

const get = async (ruta) =>
  (await api.get(ruta)).data;

const post = async (ruta, datos) =>
  (await api.post(ruta, datos)).data;

const put = async (ruta, datos = {}) =>
  (await api.put(ruta, datos)).data;

const segmento = (valor) =>
  encodeURIComponent(String(valor));

export const serviceOrden = {

  // LISTAR PROCESOS

  VerProcesos() {
    return get("/orden/proceso");
  },

  // LISTAR CATEGORÍAS

  VerCategorias(id_agencia) {
    return get(
      `/orden/category/${segmento(id_agencia)}`
    );
  },

  VerCategoriasSeco() {
    return get("/orden/categorySeco/");
  },

  // LISTAR PRODUCTOS

  VerProductos(id_categoria) {
    return get(
      `/orden/product/${segmento(id_categoria)}`
    );
  },

  // GENERAR NUEVA ORDEN

  GenerarNewOrden(orden) {
    return post("/orden", orden);
  },

  // REPORTE DE ÓRDENES POR AGENCIA

  ReportexAgencas(idagencia, page) {
    return get(
      `/orden/agenciaReporte/${segmento(idagencia)}/${segmento(page)}`
    );
  },

  // REPORTE DE ÓRDENES POR FECHAS

  ReportexAgencasxDIa(idagencia, f1, f2) {
    return get(
      `/orden/ordenesdeldia/${segmento(idagencia)}/${segmento(f1)}/${segmento(f2)}`
    );
  },

  // OBTENER DETALLE DE LA ORDEN

  ReportedetalleOrden(numeroorden) {
    return get(
      `/orden/detalle/${segmento(numeroorden)}`
    );
  },

  // ANULAR ORDEN

  anularOrden(id_mesa, idorden, motivo) {
    return put(
      `/orden/servicioanularorden/${segmento(id_mesa)}/${segmento(idorden)}`,
      { motivo }
    );
  },

  // OBTENER DATOS DE LA ORDEN

  datosOrden(id) {
    return get(
      `/orden/datosOrden/${segmento(id)}`
    );
  },

  // ACTUALIZAR ORDEN

  ActualizarOrden(id, detalle) {
    return put(
      `/orden/actualizarOrden/${segmento(id)}`,
      detalle
    );
  },

  // MARCAR ORDEN COMO PROCESADA

  Procesado(id, procesado) {
    return put(
      `/orden/procesado/${segmento(id)}/${segmento(procesado)}`
    );
  },

};

export default serviceOrden;