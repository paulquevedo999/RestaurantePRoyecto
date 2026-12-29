import api from "../api/axios";

// Funciones para las peticiones HTTP

const get = async (ruta) =>
  (await api.get(ruta)).data;

const post = async (ruta, datos) =>
  (await api.post(ruta, datos)).data;

const put = async (ruta, datos) =>
  (await api.put(ruta, datos)).data;

const segmento = (valor) =>
  encodeURIComponent(String(valor));

export const serviceCiudad = {

  // LISTAR PROVINCIAS

  listarProvincias() {
    return get("/ciudad/provincia");
  },

  // LISTAR CIUDADES

  listar() {
    return get("/ciudad");
  },

  // REGISTRAR NUEVA CIUDAD

  Nuevo(ciudad) {
    return post("/ciudad", ciudad);
  },

  // EDITAR CIUDAD

  Editar(ciudad, id) {
    return put(
      `/ciudad/${segmento(id)}`,
      ciudad
    );
  },

  // LISTAR CIUDADES POR PROVINCIA

  verCiudadxProvincia(idprovincia) {
    return get(
      `/ciudad/c/${segmento(idprovincia)}`
    );
  },

};

export default serviceCiudad;