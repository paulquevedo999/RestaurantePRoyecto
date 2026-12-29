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

export const serviceCategoria = {

  // LISTAR CATEGORÍAS POR AGENCIA

  get_catgoria(idagencia) {
    return get(
      `/categorias/${segmento(idagencia)}`
    );
  },

  // LISTAR CATEGORÍAS DE PRODUCTOS

  get_categoriaProductos(idagencia) {
    return get(
      `/categorias/categoriasProductos/${segmento(idagencia)}`
    );
  },

  // CREAR CATEGORÍA

  CrearCatgoria(categoria) {
    return post(
      "/categorias/nuevaCategoria",
      categoria
    );
  },

  // EDITAR CATEGORÍA

  EditarCategoria(categoria) {
    return put(
      `/categorias/editarCategoria/${segmento(categoria.id)}`,
      categoria
    );
  },

};

export default serviceCategoria;