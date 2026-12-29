import api from "../api/axios";

// Funciones para las peticiones HTTP

const get = async (ruta) =>
  (await api.get(ruta)).data;

const post = async (ruta, datos) =>
  (await api.post(ruta, datos)).data;

const put = async (ruta, datos = {}) =>
  (await api.put(ruta, datos)).data;

const segmento = (valor) =>
  encodeURIComponent(String(valor));

export const serviceProceso = {

  // LISTAR PROCESOS Y MESAS

  verprocesos(id_agencia) {
    return get(
      `/procesos/${segmento(id_agencia)}`
    );
  },

  // LISTAR MESAS DISPONIBLES

  vermesasDisponibles(id_agencia) {
    return get(
      `/procesos/orden/${segmento(id_agencia)}`
    );
  },

  // REGISTRAR PROCESO

  grabarProceso(proceso) {
    return post(
      "/procesos",
      proceso
    );
  },

  // ACTUALIZAR COORDENADAS DE LA MESA

  actualizaCoordendas(proceso) {
    return post(
      "/procesos/editac",
      proceso
    );
  },

  // EDITAR INFORMACIÓN DEL PROCESO

  edita(proceso) {
    return post(
      "/procesos/editainformacion",
      proceso
    );
  },

  // CONSULTAR MESAS PENDIENTES DE FACTURACIÓN

  vermesaafacturar(id_agencia) {
    return get(
      `/procesos/facturarMesa/${segmento(id_agencia)}`
    );
  },

  // LIBERAR MESA DESPUÉS DE FACTURAR

  liberarMesa(id_mesa, idorden) {
    return put(
      `/procesos/liberamesa/${segmento(id_mesa)}/${segmento(idorden)}`
    );
  },

};

export default serviceProceso;