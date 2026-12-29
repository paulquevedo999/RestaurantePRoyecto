import api from "../api/axios";

const get = async (ruta) => (await api.get(ruta)).data;

const post = async (ruta, datos) =>
  (await api.post(ruta, datos)).data;

const put = async (ruta, datos) =>
  (await api.put(ruta, datos)).data;

const segmento = (valor) =>
  encodeURIComponent(String(valor));

export const serviceCliente = {

  listar() {
    return get("/ciudad");
  },

  BuscarxCedula(cedula, idagencia, tipo) {
    return get(
      `/clientes/Xcedula/${segmento(cedula)}/${segmento(idagencia)}/${segmento(tipo)}`
    );
  },

  BuscarxnombreApellido(textoabuscar, idgencia, tipo) {

    const texto = String(textoabuscar).toUpperCase();

    return get(
      `/clientes/Xnombreapellido/${segmento(texto)}/${segmento(idgencia)}/${segmento(tipo)}`
    );
  },

  Nuevo(cliente) {
    return post("/clientes/crear", cliente);
  },

  Editar(cliente, cedula) {
    return put(
      `/clientes/editar/${segmento(cedula)}`,
      cliente
    );
  },

  listarUsuariosxAgencia(idagencia, tipo) {
    return get(
      `/clientes/listaclientesxagencia/${segmento(idagencia)}/${segmento(tipo)}`
    );
  },

  listarAgencias() {
    return get("/clientes/listaAgencias");
  },

  TotaldeClientesxagencia(idagencia, tipo) {
    return get(
      `/clientes/numeroClientesxAgencia/${segmento(idagencia)}/${segmento(tipo)}`
    );
  },

  editarCorreo(id, email) {
    return put(
      `/clientes/editarCorreo/${segmento(id)}`,
      { email }
    );
  },

};

export default serviceCliente;