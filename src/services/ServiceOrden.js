import api from "../api/axios";

const get = async (ruta) => (await api.get(ruta)).data;
const post = async (ruta, datos) => (await api.post(ruta, datos)).data;
const put = async (ruta, datos = {}) => (await api.put(ruta, datos)).data;
const segmento = (valor) => encodeURIComponent(String(valor));

export const serviceOrden = {
  // Procesos y catálogo
  VerProcesos() {
    return get("/orden/proceso");
  },

  VerCategorias(id_agencia) {
    return get(`/orden/category/${segmento(id_agencia)}`);
  },

  VerCategoriasSeco() {
    return get("/orden/categorySeco/");
  },

  VerProductos(id_categoria) {
    return get(`/orden/product/${segmento(id_categoria)}`);
  },

  // Generar y consultar órdenes
  GenerarNewOrden(orden) {
    return post("/orden", orden);
  },

  ReportexAgencas(idagencia, page) {
    return get(
      `/orden/agenciaReporte/${segmento(idagencia)}/${segmento(page)}`
    );
  },

  ReportexAgencasxDIa(idagencia, f1, f2) {
    return get(
      `/orden/ordenesdeldia/${segmento(idagencia)}/${segmento(f1)}/${segmento(f2)}`
    );
  },

  ReportedetalleOrden(numeroorden) {
    return get(`/orden/detalle/${segmento(numeroorden)}`);
  },

  datosOrden(id) {
    return get(`/orden/datosOrden/${segmento(id)}`);
  },

  // Actualizar, anular y marcar órdenes
  anularOrden(id_mesa, idorden, motivo) {
    return put(
      `/orden/servicioanularorden/${segmento(id_mesa)}/${segmento(idorden)}`,
      { motivo }
    );
  },

  ActualizarOrden(id, detalle) {
    return put(`/orden/actualizarOrden/${segmento(id)}`, detalle);
  },

  // Ruta NUEVA: instalar primero en el backend para habilitar edición completa.
 
  ActualizarOrdenCompleta: async (idorden, payload) => {

    const { data } = await api.put(
        `/orden/actualizarOrdenCompleta/${idorden}`,
        payload
    );

    return data;
},

  Procesado(id, procesado) {
    return put(`/orden/procesado/${segmento(id)}/${segmento(procesado)}`);
  },
};


export default serviceOrden;
