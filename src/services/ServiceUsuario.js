// Servicio migrado de Angular a React. Reutiliza Axios y su interceptor JWT.
import api from "../api/axios";

const get = async (ruta) => (await api.get(ruta)).data;
const post = async (ruta, datos) => (await api.post(ruta, datos)).data;
const put = async (ruta, datos) => (await api.put(ruta, datos)).data;
const segmento = (v) => {
  if (v == null || String(v).trim() === "") throw new Error("Parámetro requerido");
  return encodeURIComponent(String(v));
};

export const serviceUsuario = {
  VerListar() {
    return get("/usuarios/");
  },
  login(usuario, security) {
    return post("/login/" + segmento(security), usuario);
  },
  activarOInactivarUsuario(usuario, id) {
    return put("/usuarios/activaInactivaUsuario/" + segmento(id), usuario);
  },
  miInformacion(id) {
    return get("/usuarios/misdatos/" + segmento(id));
  },
  actualizarmisdatos(usuario, id) {
    return put("/usuarios/actualizarmisdatos/" + segmento(id), usuario);
  },
  cambiarmicontrasena(contrasena, id) {
    return put("/usuarios/cambiodecontrasena/" + segmento(id), contrasena);
  },
  BuscarUsuariosAdmin(texto) {
    return get("/usuarios/buscarusuario/" + segmento(String(texto ?? "").trim().toUpperCase()));
  },
  register(usuario) {
    return post("/usuarios/register", usuario);
  },
  restablecercontrasena(usuario, id) {
    return put("/usuarios/restablecercontrasena/" + segmento(id), usuario);
  },
  actualizaruseradmin(usuario, id) {
    return put("/usuarios/actualizaruseradmin/" + segmento(id), usuario);
  },
  cargarAvatar(id) {
    return get("/usuarios/cargarAvatar/" + segmento(id));
  },
};

export default serviceUsuario;
