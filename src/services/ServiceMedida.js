// QSoft | Unidades de medida. Mantiene las rutas del ServiceMedida de Angular.
import api from "../api/axios";

export const serviceMedida = {
  async get() {
    return (await api.get("/medidas")).data;
  },
  async post(data) {
    return (await api.post("/medidas", data)).data;
  },
  async put(data, id) {
    // El backend recibe el ID en el cuerpo; la ruta no tiene /:id.
    return (await api.put("/medidas", { ...data, id })).data;
  },
};

export default serviceMedida;
