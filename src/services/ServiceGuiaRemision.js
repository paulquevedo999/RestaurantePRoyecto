import api from "../api/axios";

// Funciones auxiliares para las peticiones HTTP.

const get = async (ruta) => (await api.get(ruta)).data;

const post = async (ruta, datos = {}) =>
    (await api.post(ruta, datos)).data;

const put = async (ruta, datos) =>
    (await api.put(ruta, datos)).data;

// Codificar parámetros de la URL.
const segmento = (valor) => encodeURIComponent(String(valor));


export const serviceGuiaRemision = {

    // ==========================================
    // GESTIÓN DE VEHÍCULOS
    // ==========================================

    // Listar vehículos por agencia.
    getVehiculos(idAgencia) {
        return get(`/vehiculos/${segmento(idAgencia)}`);
    },

    // Registrar un nuevo vehículo.
    post(data) {
        return post("/vehiculos", data);
    },

    // Actualizar información del vehículo.
    put(data) {
        return put("/vehiculos", data);
    },


    // ==========================================
    // GUÍAS DE REMISIÓN
    // ==========================================

    // Generar una nueva guía de remisión.
    generarGuiadeRemision(
        idfactura,
        idvehiculo,
        idagencia,
        data
    ) {
        return post(
            `/guiaremision/generaGuia/${segmento(idfactura)}/${segmento(idvehiculo)}/${segmento(idagencia)}`,
            data
        );
    },

    // Consultar guías de remisión por fechas y agencia.
    reporteGuiaRemison(idagencia, f1, f2) {
        return get(
            `/guiaremision/reporte/${segmento(idagencia)}/${segmento(f1)}/${segmento(f2)}`
        );
    },

    // Actualizar autorización de la guía.
    actualizarAutorizacion(id, claveAcceso) {
        return post(
            `/guiaremision/actualizarAutorizacion/${segmento(id)}/${segmento(claveAcceso)}`
        );
    },

    // Generar o consultar el RIDE de la guía.
    generaRide(id) {
        return get(
            `/guiaremision/rideGuia/${segmento(id)}`
        );
    },

    // Enviar guía de remisión por correo electrónico.
    EnviarGuiaalcorreo(id) {
        return post(
            `/guiaremision/remitirMailGuiaremison/${segmento(id)}`
        );
    },

    // Consultar el detalle de una guía de remisión.
    viewguia(id) {
        return get(
            `/guiaremision/viewguia/${segmento(id)}`
        );
    },

};

export default serviceGuiaRemision;