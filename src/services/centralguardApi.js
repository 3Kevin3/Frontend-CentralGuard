import { api } from './api';

export const authApi = {
  login: (correo, contrasenia) => api.post('/api/users/login', { correo, contrasenia }, { auth: false }),
  register: (payload) => api.post('/api/users/register', payload, { auth: false }),
  recuperar: (payload) => api.post('/api/users/recuperar', payload, { auth: false }),
  perfil: () => api.get('/api/users/perfil'),
};

export const usersApi = {
  listar: (query) => api.get('/api/users', { query }),
  crear: (payload) => api.post('/api/users', payload),
  actualizar: (id, payload) => api.patch(`/api/users/${id}`, payload),
  eliminar: (id) => api.delete(`/api/users/${id}`),
};

export const conjuntosApi = {
  listar: (query) => api.get('/api/conjuntos', { query }),
  obtener: (id) => api.get(`/api/conjuntos/${id}`),
  crear: (payload) => api.post('/api/conjuntos', payload),
  actualizar: (id, payload) => api.patch(`/api/conjuntos/${id}`, payload),
  eliminar: (id) => api.delete(`/api/conjuntos/${id}`),
};

export const puestosApi = {
  listar: (query) => api.get('/api/puestos', { query }),
  obtener: (id) => api.get(`/api/puestos/${id}`),
  crear: (payload) => api.post('/api/puestos', payload),
  actualizar: (id, payload) => api.patch(`/api/puestos/${id}`, payload),
  eliminar: (id) => api.delete(`/api/puestos/${id}`),
};

export const equiposApi = {
  listar: (query) => api.get('/api/equipos', { query }),
  obtener: (id) => api.get(`/api/equipos/${id}`),
  crear: (payload) => api.post('/api/equipos', payload),
  actualizar: (id, payload) => api.patch(`/api/equipos/${id}`, payload),
  eliminar: (id) => api.delete(`/api/equipos/${id}`),
};

export const turnosApi = {
  listar: (query) => api.get('/api/turnos', { query }),
  obtener: (id) => api.get(`/api/turnos/${id}`),
  crear: (payload) => api.post('/api/turnos', payload),
  actualizar: (id, payload) => api.patch(`/api/turnos/${id}`, payload),
  aceptar: (id) => api.patch(`/api/turnos/${id}/aceptar`, {}),
  finalizar: (id, payload) => api.patch(`/api/turnos/${id}/finalizar`, payload || {}),
  eliminar: (id) => api.delete(`/api/turnos/${id}`),
};

export const rondasApi = {
  listar: (query) => api.get('/api/rondas', { query }),
  obtener: (id) => api.get(`/api/rondas/${id}`),
  crear: (payload) => api.post('/api/rondas', payload),
  actualizar: (id, payload) => api.patch(`/api/rondas/${id}`, payload),
  eliminar: (id) => api.delete(`/api/rondas/${id}`),
};

export const personasApi = {
  listar: (query) => api.get('/api/personas-acceso', { query }),
  obtener: (id) => api.get(`/api/personas-acceso/${id}`),
  crear: (payload) => api.post('/api/personas-acceso', payload),
  actualizar: (id, payload) => api.patch(`/api/personas-acceso/${id}`, payload),
  eliminar: (id) => api.delete(`/api/personas-acceso/${id}`),
};

export const vehiculosApi = {
  listar: (query) => api.get('/api/vehiculos', { query }),
  obtener: (id) => api.get(`/api/vehiculos/${id}`),
  crear: (payload) => api.post('/api/vehiculos', payload),
  actualizar: (id, payload) => api.patch(`/api/vehiculos/${id}`, payload),
  eliminar: (id) => api.delete(`/api/vehiculos/${id}`),
};

export const registrosAccesoApi = {
  listar: (query) => api.get('/api/registros-acceso', { query }),
  obtener: (id) => api.get(`/api/registros-acceso/${id}`),
  crear: (payload) => api.post('/api/registros-acceso', payload),
  registrarSalida: (id, payload) => api.patch(`/api/registros-acceso/${id}/salida`, payload || {}),
  actualizar: (id, payload) => api.put(`/api/registros-acceso/${id}`, payload),
  eliminar: (id) => api.delete(`/api/registros-acceso/${id}`),
};

export const novedadesApi = {
  listar: (query) => api.get('/api/novedades', { query }),
  obtener: (id) => api.get(`/api/novedades/${id}`),
  crear: (payload) => api.post('/api/novedades', payload),
  actualizar: (id, payload) => api.patch(`/api/novedades/${id}`, payload),
  eliminar: (id) => api.delete(`/api/novedades/${id}`),
};

export const objetosApi = {
  listar: (query) => api.get('/api/objetos-perdidos', { query }),
  obtener: (id) => api.get(`/api/objetos-perdidos/${id}`),
  crear: (payload) => api.post('/api/objetos-perdidos', payload),
  actualizar: (id, payload) => api.patch(`/api/objetos-perdidos/${id}`, payload),
  eliminar: (id) => api.delete(`/api/objetos-perdidos/${id}`),
};

export const pedidosApi = {
  listar: (query) => api.get('/api/pedidos', { query }),
  obtener: (id) => api.get(`/api/pedidos/${id}`),
  crear: (payload) => api.post('/api/pedidos', payload),
  actualizar: (id, payload) => api.patch(`/api/pedidos/${id}`, payload),
  eliminar: (id) => api.delete(`/api/pedidos/${id}`),
};

export const mensajesApi = {
  listar: (query) => api.get('/api/mensajes', { query }),
  crear: (payload) => api.post('/api/mensajes', payload),
  actualizar: (id, payload) => api.patch(`/api/mensajes/${id}`, payload),
  eliminar: (id) => api.delete(`/api/mensajes/${id}`),
};

export const advertenciasApi = {
  listar: (query) => api.get('/api/advertencias', { query }),
  crear: (payload) => api.post('/api/advertencias', payload),
  eliminar: (id) => api.delete(`/api/advertencias/${id}`),
};

export const parqueaderosApi = {
  getConfig: () => api.get('/api/parqueaderos/config'),
  updateConfig: (cupo_visitantes) => api.put('/api/parqueaderos/config', { cupo_visitantes }),
};
