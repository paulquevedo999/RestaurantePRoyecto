import axios from "axios";
import api from "../api/axios";

// QSoft | Cargas multipart/form-data migradas desde Angular.
// Devuelve Promises con response.data, no eventos HttpEvent ni Observables.

function rutaInterna(path) {
  const ruta = String(path ?? "").trim();
  // No enviar el token del interceptor a servidores ajenos a la API.
  if (!ruta || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(ruta)) {
    throw new Error("La ruta de carga debe ser relativa a la API.");
  }
  return "/" + ruta.replace(/^\/+/, "");
}

async function enviarArchivo(archivo, id, path, onUploadProgress) {
  if (!archivo || id == null) throw new Error("Selecciona un archivo y un identificador.");
  const formData = new FormData();
  // Los nombres de los campos son exactamente los del backend Angular.
  formData.append("file", archivo);
  formData.append("id", String(id));
  const response = await api.post(rutaInterna(path), formData, {
    // Sobrescribe el Content-Type JSON configurado en Axios.
    // Axios/navegador añade el boundary correcto del multipart.
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress,
  });
  return response.data;
}

export const subirImagenesArchivos = {
  // Método histórico de carga múltiple: usa "image", no "file".
  // En Angular era XMLHttpRequest SIN Authorization. Se usa axios sin el
  // interceptor para conservar ese comportamiento y no filtrar el token
  // a una URL arbitraria. El argumento parms no se usaba en Angular.
  async subir_imagenes(url1, parms, files, onUploadProgress) {
    const formData = new FormData();
    for (const archivo of files || []) formData.append("image", archivo, archivo.name);
    const response = await axios.post(url1, formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress,
    });
    return response.data;
  },

  subirFoto: enviarArchivo,
  subirBanner: enviarArchivo,
  subirFirma: enviarArchivo,
  subirImagenesProductos: enviarArchivo,
  SubirAvatar: enviarArchivo,
};

export default subirImagenesArchivos;
