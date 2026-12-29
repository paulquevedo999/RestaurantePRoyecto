import axios from "axios";

// Servidor de notificaciones de Angular: GLOBAL.websocketUrl.
// No es la base /api de facturación. Se usa la URL que facilitaste.
// Opcionalmente puedes sobrescribirla con REACT_APP_WEBSOCKET_URL en .env.
const base = String(process.env.REACT_APP_WEBSOCKET_URL || "https://websocketapp2021.herokuapp.com/").trim();

export const serviceNotificar = {
  configurado() {
    try {
      return ["http:", "https:"].includes(new URL(base).protocol);
    } catch {
      return false;
    }
  },

  async notificarNuevaOrden(data) {
    if (!serviceNotificar.configurado()) {
      throw new Error("Configura REACT_APP_WEBSOCKET_URL para enviar notificaciones.");
    }
    const token = localStorage.getItem("token");
    if (!token) throw new Error("Sesión no disponible para enviar la notificación.");
    // Usar la URL independiente que ya utilizaba el servicio Angular.
    const url = base.replace(/\/+$/, "") + "/notificacionNuevaOrden_Softwaredefacturacion";
    const respuesta = await axios.post(url, data, {
      headers: { "Content-Type": "application/json", Authorization: token },
      timeout: 12000,
    });
    return respuesta.data;
  },
};

export default serviceNotificar;
