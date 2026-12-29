import api from "../api/axios";

// QSoft | Relación entre productos y artículos de inventario.
// Se conservan las rutas y los parámetros del servicio Angular.
const segmento = (valor) => encodeURIComponent(String(valor));
const get = async (ruta) => (await api.get(ruta)).data;
const post = async (ruta, datos) => (await api.post(ruta, datos)).data;

export const serviceProductoArticulo = {
  // cant = { cantidad: number }
  anadirArticulo(idarticulo, idproducto, cant) {
    return post(`/productosArticulos/${segmento(idarticulo)}/${segmento(idproducto)}`, cant);
  },

  // El token lo agrega el interceptor, no se manda en el cuerpo JSON.
  DropArticulo(idarticulo, idproducto) {
    return post(`/productosArticulos/delete/${segmento(idarticulo)}/${segmento(idproducto)}`, {});
  },

  verAriculos(idproducto) {
    return get(`/productosArticulos/articulosxproducto/${segmento(idproducto)}`);
  },
};

export default serviceProductoArticulo;
