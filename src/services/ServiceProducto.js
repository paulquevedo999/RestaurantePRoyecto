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

const cuerpoJson = (valor) =>
  typeof valor === "string"
    ? JSON.stringify(valor)
    : valor;

export const serviceProducto = {

  // LISTAR PRODUCTOS POR CATEGORÍA

  listarProductos(id_categoria) {
    return get(
      `/productos/listaProductos/${segmento(id_categoria)}`
    );
  },

  // LISTAR TARIFAS

  tarifas() {
    return get("/productos/tarifas");
  },

  // LISTAR IMPUESTOS

  impuestos() {
    return get("/productos/impuestos");
  },

  // REGISTRAR PRODUCTO

  grabarProducto(producto) {
    return post("/productos/crear", producto);
  },

  // ACTUALIZAR PRODUCTO

  actualizarProducto(producto, idPro) {
    return put(
      `/productos/actualizar/${segmento(idPro)}`,
      producto
    );
  },

  // ACTUALIZAR CATEGORÍA DEL PRODUCTO

  actualizarCtegoriaProducto(categoria, idPro) {
    return put(
      `/productos/actcategoria/${segmento(idPro)}`,
      cuerpoJson(categoria)
    );
  },

  // BUSCAR PRODUCTO POR CÓDIGO

  buscarProductoxCodigo(codigoProducto, idagencia) {
    return get(
      `/productos/buscarxCodigo/${segmento(codigoProducto)}/${segmento(idagencia)}`
    );
  },

  // LOCALIZAR PRODUCTO POR NOMBRE

  localizarProductoxNombre(criteriodebusqueda, idagencia) {
    return get(
      `/productos/localizarProductos/${segmento(criteriodebusqueda)}/${segmento(idagencia)}`
    );
  },

  // CAMBIAR COLOR DEL PRODUCTO

  cambiadeColor(color, idProducto) {
    return put(
      `/productos/color/${segmento(idProducto)}`,
      cuerpoJson(color)
    );
  },

};

export default serviceProducto;