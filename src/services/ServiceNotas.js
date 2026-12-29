import api from "../api/axios";

// QSoft | Notas rápidas de órdenes y administración de notas.
// GLOBAL.url + "api/notas" de Angular ya incluye la base /api en Axios.
const segmento = (valor) => encodeURIComponent(String(valor));

export const serviceNotas = {
  async leer(idagencia) {
    return (await api.get(`/notas/${segmento(idagencia)}`)).data;
  },
  async grabar(data, idagencia) {
    return (await api.post(`/notas/${segmento(idagencia)}`, { nota: data })).data;
  },
  async delete(id) {
    // El interceptor incorpora Authorization. No se coloca en el cuerpo.
    return (await api.put(`/notas/${segmento(id)}`, {})).data;
  },
};

export default serviceNotas;
