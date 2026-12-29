import api from "../api/axios";

// QSoft | Artículos, medidas y kardex. Reutiliza el Axios autenticado.
const segmento = (valor) => encodeURIComponent(String(valor));
const get = async (ruta) => (await api.get(ruta)).data;
const post = async (ruta, datos) => (await api.post(ruta, datos)).data;
const put = async (ruta, datos) => (await api.put(ruta, datos)).data;

export const serviceArticulos = {
  // Medidas.
  conseguirMedidas() {
    return get("/articulos/medidas");
  },

  // Artículos.
  ListarArticulos(idagencia) {
    return get(`/articulos/${segmento(idagencia)}`);
  },

  NuevoArticulo(articulo, idagencia, iduser) {
    return post(`/articulos/crear/${segmento(idagencia)}/${segmento(iduser)}`, articulo);
  },

  EditaArticulo(articulo, idarticulo) {
    return put(`/articulos/edita/${segmento(idarticulo)}`, articulo);
  },

  localizaArticulo(idagencia, textoaBuscar) {
    return get(`/articulos/localiza/${segmento(idagencia)}/${segmento(textoaBuscar)}`);
  },

  // Kardex.
  kardex(idarticulo, page) {
    return get(`/kardex/${segmento(idarticulo)}/${segmento(page)}`);
  },

  ajusteStock(articulo, tipo, iduser, cant) {
    return post(`/kardex/ajuste/${segmento(tipo)}/${segmento(iduser)}/${segmento(cant)}`, articulo);
  },
};

export default serviceArticulos;
