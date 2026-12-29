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

export const serviceAgencia = {

  // LISTAR NEGOCIOS

  get_negocios() {
    return get("/agencias");
  },

  // DESCARGAR FIRMA ELECTRÓNICA

  DescragarFirma(id_agencia) {
    return get(
      `/agencias/descargarFirma/${segmento(id_agencia)}`
    );
  },

  // CREAR NEGOCIO

  crearNegocio(agencia) {
    return post("/agencias/nuevAgencia", agencia);
  },

  // EDITAR NEGOCIO

  editarNegocio(agencia, id) {
    return put(
      `/agencias/editaAgencia/${segmento(id)}`,
      agencia
    );
  },

  // LISTAR USUARIOS DE LA AGENCIA

  usuariosAgencia(id_agencia) {
    return get(
      `/agencias/usuariosxagencia/${segmento(id_agencia)}`
    );
  },

  // OBTENER INFORMACIÓN DE LA AGENCIA

  datosMiagencia(id_agencia) {
    return get(
      `/agencias/datosmiagencia/${segmento(id_agencia)}`
    );
  },

  // VALIDAR FIRMA ELECTRÓNICA

  validadFirmaElectronica(id_agencia) {
    return get(
      `/agencias/validadFirma/${segmento(id_agencia)}`
    );
  },

  // EDITAR AGENCIA DE USUARIOS

  editarAgenciaUsuarios(agencia, id) {
    return put(
      `/agencias/editaAgenciaUsuario/${segmento(id)}`,
      agencia
    );
  },

};

export default serviceAgencia;