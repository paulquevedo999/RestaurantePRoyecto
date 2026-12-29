import api from "../api/axios";

// Funciones para centralizar las peticiones
const get = async (ruta) => {
  const response = await api.get(ruta);
  return response.data;
};

const post = async (ruta, datos = {}) => {
  const response = await api.post(ruta, datos);
  return response.data;
};

const segmento = (valor) => encodeURIComponent(String(valor));

export const serviceFactura = {

  // FACTURACIÓN

  Formadepago() {
    return get("/facturacion/formaPago");
  },

  FP() {
    return get("/facturacion/fp");
  },

  MetodoPago() {
    return get("/facturacion/metodoPago");
  },

  estadofactura() {
    return get("/facturacion/estadofactura");
  },

  grabarFactura(factura) {
    return post("/facturacion", factura);
  },

  grabarFacturaNoSRI(factura) {
    return post("/facturacion/noSRI", factura);
  },

  // COBROS Y CAJA

  RealizarCobro(cobro, idfactura) {
    return post(
      `/facturacion/realizarCobroFacturasPendientes/${segmento(idfactura)}`,
      cobro
    );
  },

  reporteCaja(idagencia) {
    return get(
      `/facturacion/cajadiaria/${segmento(idagencia)}`
    );
  },

  facturasxCobrar(idagencia) {
    return get(
      `/facturacion/facturasxcobrar/${segmento(idagencia)}`
    );
  },

  reporteCajaxFechas(idagencia, f1, f2) {
    return get(
      `/facturacion/cajadiariaxfechas/${segmento(idagencia)}/${segmento(f1)}/${segmento(f2)}`
    );
  },

  reporteTipoCobro(idagencia, f1, f2) {
    return get(
      `/facturacion/reporteTipocobro/${segmento(idagencia)}/${segmento(f1)}/${segmento(f2)}`
    );
  },

  // ELIMINACIÓN, ANULACIÓN Y FIRMA

  EliminarFactura(idfact, idagencia) {
    return post(
      `/eliminarFacturas/eliminarFact/${segmento(idfact)}/${segmento(idagencia)}`
    );
  },

  AnularFactura(idfact, idagencia) {
    return post(
      `/eliminarFacturas/anular/${segmento(idfact)}/${segmento(idagencia)}`
    );
  },

  FacturaSinger(idfact, idagencia) {
    return post(
      `/singer/facturaReload/${segmento(idfact)}/${segmento(idagencia)}`
    );
  },

  // REPORTES

  reporteFacturasmanuales(idagencia, f1, f2) {
    return get(
      `/facturacion/reporteFacturasManuales/${segmento(idagencia)}/${segmento(f1)}/${segmento(f2)}`
    );
  },

  enlistarFacturaelectronicadeldia(
    idagencia,
    ambienteSeleccionado
  ) {
    return get(
      `/facturacion/reportefactElectronica_hoy/${segmento(idagencia)}/${segmento(ambienteSeleccionado)}`
    );
  },

  detallefactura(idfactura) {
    return get(
      `/facturacion/reportefactElectronicadetalle/${segmento(idfactura)}`
    );
  },

  reporteGeneral(f1, f2, idagencia, estado, ambiente) {
    return get(
      `/facturacion/reportefacturacion/${segmento(f1)}/${segmento(f2)}/${segmento(idagencia)}/${segmento(estado)}/${segmento(ambiente)}`
    );
  },

  GraficasFacturacion(f1, f2, idagencia) {
    return get(
      `/facturacion/graficasFacturacion/${segmento(f1)}/${segmento(f2)}/${segmento(idagencia)}`
    );
  },

  // PDF Y COMPROBANTES ELECTRÓNICOS

  genararPDFFactura(idFact) {
    return get(
      `/factElectronica/rideFacturacion/${segmento(idFact)}`
    );
  },

  enviarComprobante(idfact) {
    return post(
      `/factElectronica/enviodecomprobantes/${segmento(idfact)}`
    );
  },

  comprobantesporautorizar(idagencia) {
    return get(
      `/facturacion/facturasxautorizar/${segmento(idagencia)}`
    );
  },

  AutorizarComprobanteFacturarSRI(idFactura) {
    return post(
      `/facturacion/autorizarFactura/${segmento(idFactura)}`
    );
  },

  ConsultarAutorizacionFacturaSri(secuencia, idagencia) {
    return get(
      `/facturacion/consultaAutorizacion/${segmento(secuencia)}/${segmento(idagencia)}`
    );
  },

};

export default serviceFactura;