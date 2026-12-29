import { serviceFactura } from "./ServiceFactura";
import { serviceCliente } from "./ServiceCliente";
import { serviceProducto } from "./ServiceProducto";
import { serviceAgencia } from "./ServiceAgencia";
import { serviceCategoria } from "./serviceCategoria";
import { serviceCiudad } from "./ServiceCiudad";
import { serviceProceso } from "./ServiceProceso";
import { serviceOrden } from "./ServiceOrden";
import { serviceGuiaRemision } from "./ServiceGuiaRemision";

export const serviciosFacturacion = {

  serviceFactura,
  serviceCliente,
  serviceProducto,
  serviceAgencia,
  serviceCategoria,
  serviceCiudad,
  serviceProceso,
  serviceOrden,
  serviceGuiaRemision

};

export default serviciosFacturacion;