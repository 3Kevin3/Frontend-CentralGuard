import { useEffect, useMemo, useState } from 'react'
import {
  conjuntosApi,
  parqueaderosApi,
  puestosApi,
  registrosAccesoApi,
  turnosApi,
  usersApi,
  vehiculosApi
} from '../../services/centralguardApi'
import Swal from 'sweetalert2'
import AdminChat from './AdminChat'

const TIPOS_PUESTO = ['Portería Principal', 'Portería Vehicular', 'Recepción', 'Parqueadero', 'Torre', 'Ronda', 'Otro']
const TIPOS_VEHICULO = ['automóvil', 'motocicleta', 'bicicleta', 'camión', 'otro']

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const nombreDe = (u) => `${u?.nombre || ''} ${u?.apellido || ''}`.trim() || 'Sin nombre'
const estadoDe = (u) => u.estado_registro || (u.activo === false ? 'pendiente' : 'aprobado')
const hoy = () => new Date().toLocaleDateString('en-CA')
const dia = (f) => String(f || '').slice(0, 10)
const hora = (h) => {
  if (!h) return '—'
  try {
    return new Date(h).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })
  } catch {
    return String(h).slice(0, 5)
  }
}

const claseEstadoCuenta = (e) => e === 'pendiente' ? 'bg-warning text-dark' : e === 'rechazado' ? 'bg-danger' : 'bg-success'

const estadoTurno = (t) => {
  if (t.estado === 'cerrado' || t.estado === 'cancelado') return 'cerrado'
  if (t.estado === 'terminado' || t.estado === 'finalizado') return 'terminado'
  if (t.estado === 'aceptado' || t.estado === 'activo') return 'aceptado'
  return dia(t.fecha) < hoy() ? 'vencido' : 'programado'
}

function CampoBusqueda({ value, onChange, etiqueta, ayuda, placeholder }) {
  return (
    <div className="search-field">
      <label className="search-label">{etiqueta}</label>
      <div className="search-box">
        <i className="bi bi-search" aria-hidden="true"></i>
        <input
          type="search"
          className="form-control"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={`${etiqueta}. ${ayuda}`}
        />
        {value && (
          <button type="button" className="search-clear" onClick={() => onChange('')} title="Borrar búsqueda" aria-label="Borrar búsqueda">
            <i className="bi bi-x-lg"></i>
          </button>
        )}
      </div>
      <small className="search-help">{ayuda}</small>
    </div>
  )
}

const ETIQUETA_TURNO = {
  programado: { texto: 'Programado', clase: 'bg-primary' },
  aceptado: { texto: 'En curso', clase: 'bg-info text-dark' },
  terminado: { texto: 'Terminado', clase: 'bg-success' },
  vencido: { texto: 'Sin aceptar', clase: 'bg-warning text-dark' },
  cerrado: { texto: 'Cerrado', clase: 'bg-secondary' }
}

const placaNorm = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
const fechaHora = (f) => f ? new Date(f).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const toast = (title) => Swal.fire({ toast: true, position: 'top-end', icon: 'success', timer: 2000, showConfirmButton: false, title })

export default function AdminPanel({ usuario: yo }) {
  const [tab, setTab] = useState('usuarios')
  const [usuarios, setUsuarios] = useState([])
  const [conjuntos, setConjuntos] = useState([])
  const [puestos, setPuestos] = useState([])
  const [turnos, setTurnos] = useState([])
  const [vehiculos, setVehiculos] = useState([])
  const [cupo, setCupo] = useState(null)
  const [dentro, setDentro] = useState([])
  const [busquedaVehiculo, setBusquedaVehiculo] = useState('')

  const [busqueda, setBusqueda] = useState('')
  const [filtroRol, setFiltroRol] = useState('Todos')
  const [busquedaConjunto, setBusquedaConjunto] = useState('')
  const [busquedaPuesto, setBusquedaPuesto] = useState('')
  const [busquedaTurno, setBusquedaTurno] = useState('')
  const [filtroTurno, setFiltroTurno] = useState('abiertos')
  const [filtroFechaTurno, setFiltroFechaTurno] = useState('')

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = async () => {
    setCargando(true)
    setError('')
    try {
      const [u, c, pu, t, vf, cfg, ac] = await Promise.all([
        usersApi.listar(),
        conjuntosApi.listar(),
        puestosApi.listar(),
        turnosApi.listar(),
        vehiculosApi.listar({ es_fijo: 'true' }),
        parqueaderosApi.getConfig(),
        registrosAccesoApi.listar({ en_predio: 'true' })
      ])
      setUsuarios(Array.isArray(u) ? u : [])
      setConjuntos(Array.isArray(c) ? c : [])
      setPuestos(Array.isArray(pu) ? pu : [])
      setTurnos(Array.isArray(t) ? t : [])
      setVehiculos(Array.isArray(vf) ? vf : [])
      setCupo(cfg?.cupo_visitantes ?? null)
      setDentro((Array.isArray(ac) ? ac : []).filter(a => a.vehiculo && placaNorm(a.vehiculo.placa)))
    } catch (err) {
      setError(`Error al cargar datos: ${err.message}`)
    } finally {
      setCargando(false)
    }
  }

  const recargarTurnos = async () => {
    try {
      const data = await turnosApi.listar()
      if (Array.isArray(data)) setTurnos(data)
    } catch { /* silencioso */ }
  }

  const recargarAccesos = async () => {
    try {
      const data = await registrosAccesoApi.listar({ en_predio: 'true' })
      if (Array.isArray(data)) setDentro(data.filter(a => a.vehiculo && placaNorm(a.vehiculo.placa)))
    } catch { /* silencioso */ }
  }

  useEffect(() => {
    cargar()
    const t = setInterval(() => { recargarTurnos(); recargarAccesos() }, 15000)
    return () => clearInterval(t)
  }, [])

  const conjuntoNombre = (ref) => {
    if (!ref) return '—'
    if (typeof ref === 'object') return ref.nombre_conjunto || '—'
    return conjuntos.find(c => String(c._id) === String(ref))?.nombre_conjunto || '—'
  }

  // ---------------- Personal (registro directo de usuarios por admin) ----------------
  const crearEmpleado = async () => {
    const { value: formValues } = await Swal.fire({
      title: 'Nuevo Trabajador / Usuario',
      html:
        '<input id="swal-nombre" class="swal2-input" placeholder="Nombre *">' +
        '<input id="swal-apellido" class="swal2-input" placeholder="Apellido *">' +
        '<input id="swal-doc" class="swal2-input" placeholder="Documento de identidad *">' +
        '<input id="swal-correo" type="email" class="swal2-input" placeholder="Correo electrónico *">' +
        '<input id="swal-pass" type="password" class="swal2-input" placeholder="Contraseña *">' +
        '<input id="swal-tel" class="swal2-input" placeholder="Teléfono">' +
        '<select id="swal-rol" class="swal2-select" style="display:flex;margin:1em auto">' +
          '<option value="vigilante">Vigilante</option>' +
          '<option value="supervisor">Supervisor</option>' +
          '<option value="administrador">Administrador</option>' +
        '</select>',
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Registrar',
      cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const nombre = document.getElementById('swal-nombre').value.trim()
        const apellido = document.getElementById('swal-apellido').value.trim()
        const doc = document.getElementById('swal-doc').value.trim()
        const correo = document.getElementById('swal-correo').value.trim().toLowerCase()
        const contrasenia = document.getElementById('swal-pass').value
        if (!nombre || !apellido || !doc || !correo || !contrasenia) {
          Swal.showValidationMessage('Nombre, apellido, documento, correo y contraseña son obligatorios')
          return false
        }
        return {
          nombre,
          apellido,
          documento: { tipo: 'CC', numero: doc },
          correo,
          contrasenia,
          telefono: document.getElementById('swal-tel').value.trim() || undefined,
          rol: document.getElementById('swal-rol').value,
          estado_registro: 'aprobado'
        }
      }
    })

    if (formValues) {
      try {
        await usersApi.crear(formValues)
        Swal.fire('Éxito', 'Trabajador registrado', 'success')
        cargar()
      } catch (err) {
        Swal.fire('Error', err.message, 'error')
      }
    }
  }

  // ---------------- Cuentas: ver y eliminar ----------------
  const verCuenta = (u) => {
    const fila = (etiqueta, valor) =>
      `<tr><th style="text-align:left;padding:6px 12px 6px 0;color:#6c757d;white-space:nowrap">${etiqueta}</th><td style="padding:6px 0">${valor}</td></tr>`

    Swal.fire({
      title: 'Información de la cuenta',
      html: `<table style="margin:0 auto;text-align:left;font-size:.95rem">
        ${fila('ID', esc(u._id))}
        ${fila('Nombre', esc(u.nombre) || '—')}
        ${fila('Apellido', esc(u.apellido) || '—')}
        ${fila('Documento', esc(u.documento?.numero) || '—')}
        ${fila('Correo', esc(u.correo) || '—')}
        ${fila('Teléfono', esc(u.telefono?.numero) || '—')}
        ${fila('Rol', esc(u.rol || 'vigilante'))}
        ${fila('Estado del registro', esc(estadoDe(u)))}
      </table>`,
      confirmButtonText: 'Cerrar'
    })
  }

  const eliminarCuenta = async (u) => {
    const myId = yo?._id || yo?.id || yo?.idusuario
    if (myId && String(u._id) === String(myId)) {
      return Swal.fire('No permitido', 'No puedes eliminar tu propia cuenta.', 'warning')
    }
    const admins = usuarios.filter(x => x.rol === 'administrador')
    if (u.rol === 'administrador' && admins.length <= 1) {
      return Swal.fire('No permitido', 'Es el único administrador. Si lo eliminas nadie podría gestionar el sistema.', 'warning')
    }

    const conf = await Swal.fire({
      title: '¿Eliminar cuenta?',
      text: `Se eliminará la cuenta de "${nombreDe(u)}" (${u.correo || 'sin correo'}). Esta acción no se puede deshacer.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    })
    if (!conf.isConfirmed) return

    try {
      await usersApi.eliminar(u._id)
      setUsuarios(prev => prev.filter(x => x._id !== u._id))
      window.dispatchEvent(new Event('registros-actualizados'))
      toast('Cuenta eliminada')
    } catch (err) {
      Swal.fire('No se pudo eliminar', err.message, 'error')
    }
  }

  // ---------------- Turnos: cerrar, reabrir y ver detalle ----------------
  const cerrarTurno = async (t) => {
    const est = estadoTurno(t)
    const forzado = est !== 'terminado'
    const vigNom = nombreDe(t.empleado)
    const puestoNom = t.puesto_vigilancia?.nombre_identificador || 'sin puesto'
    const r = await Swal.fire({
      title: forzado ? '¿Forzar el cierre?' : '¿Cerrar turno?',
      html: `<div style="text-align:left;font-size:.95rem">
        <p>${esc(vigNom)} · ${esc(dia(t.fecha))} · ${esc(hora(t.hora_inicio))}-${esc(hora(t.hora_fin))} · ${esc(puestoNom)}</p>
        ${t.nota_terminado ? `<p><b>Nota de entrega del vigilante:</b> ${esc(t.nota_terminado)}</p>` : ''}
        ${forzado ? `<p class="text-danger">El vigilante todavía no terminó este turno (estado: ${esc(ETIQUETA_TURNO[est].texto)}). Si lo cierras ahora, queda cerrado sin su confirmación.</p>` : ''}
      </div>`,
      input: 'textarea',
      inputLabel: 'Observación de cierre (opcional)',
      inputPlaceholder: 'Ej: Entregó el puesto sin novedades',
      showCancelButton: true,
      confirmButtonText: forzado ? 'Sí, forzar cierre' : 'Sí, cerrar turno',
      confirmButtonColor: forzado ? '#d33' : '#198754',
      cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return

    await actualizarTurno(t, {
      estado: 'cerrado',
      fecha_cierre: new Date().toISOString(),
      cerrado_por: yo?.nombre || 'Administrador',
      observacion_cierre: (r.value || '').trim() || null
    }, forzado ? 'Turno cerrado (forzado)' : 'Turno cerrado')
  }

  const reabrirTurno = async (t) => {
    const previo = t.fecha_terminado ? 'terminado' : t.fecha_aceptacion ? 'aceptado' : 'programado'
    const r = await Swal.fire({
      title: '¿Reabrir turno?',
      text: `El turno volverá al estado "${ETIQUETA_TURNO[previo].texto}".`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, reabrir',
      cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return

    await actualizarTurno(t, { estado: previo, fecha_cierre: null, cerrado_por: null, observacion_cierre: null }, 'Turno reabierto')
  }

  const actualizarTurno = async (t, cambios, mensajeOk) => {
    try {
      const actualizado = await turnosApi.actualizar(t._id, cambios)
      setTurnos(prev => prev.map(x => x._id === t._id ? actualizado : x))
      toast(mensajeOk)
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const verDetalle = (t) => {
    const est = estadoTurno(t)
    const fila = (k, v) => `<tr><th style="text-align:left;padding:4px 12px 4px 0;color:#6c757d;white-space:nowrap;vertical-align:top">${k}</th><td style="padding:4px 0">${v}</td></tr>`
    Swal.fire({
      title: 'Detalle del turno',
      html: `<table style="margin:0 auto;text-align:left;font-size:.95rem">
        ${fila('Vigilante', esc(nombreDe(t.empleado)))}
        ${fila('Conjunto', esc(t.conjunto?.nombre_conjunto || '—'))}
        ${fila('Puesto', esc(t.puesto_vigilancia?.nombre_identificador || '—'))}
        ${fila('Fecha y horario', `${esc(dia(t.fecha))} · ${esc(hora(t.hora_inicio))}-${esc(hora(t.hora_fin))}`)}
        ${fila('Asignado por', esc(t.asignado_por) || '—')}
        ${t.observaciones ? fila('Instrucciones', esc(t.observaciones)) : ''}
        ${fila('Estado', esc(ETIQUETA_TURNO[est].texto))}
        ${fila('Aceptado', esc(fechaHora(t.fecha_aceptacion)))}
        ${fila('Terminado', esc(fechaHora(t.fecha_terminado)))}
        ${fila('Nota de entrega', esc(t.nota_terminado) || 'Sin nota')}
        ${t.estado === 'cerrado'
          ? fila('Cerrado por', esc(t.cerrado_por) || '—') + fila('Fecha de cierre', esc(fechaHora(t.fecha_cierre))) + fila('Observación de cierre', esc(t.observacion_cierre) || 'Sin observación')
          : ''}
      </table>`,
      confirmButtonText: 'Cerrar'
    })
  }

  // ---------------- Puestos ----------------
  const formularioPuesto = async (p = {}) => {
    const pConjuntoId = p.conjunto?._id || p.conjunto || ''
    const opcionesConjunto = conjuntos
      .filter(c => c.activo !== false || String(c._id) === String(pConjuntoId))
      .map(c => `<option value="${esc(c._id)}" ${String(c._id) === String(pConjuntoId) ? 'selected' : ''}>${esc(c.nombre_conjunto)}</option>`)
      .join('')
    const opcionesTipo = TIPOS_PUESTO
      .map(tp => `<option value="${esc(tp)}" ${p.tipo_puesto === tp ? 'selected' : ''}>${esc(tp)}</option>`)
      .join('')

    const { value } = await Swal.fire({
      title: p._id ? 'Editar puesto' : 'Nuevo puesto',
      html:
        `<input id="pu-nombre" class="swal2-input" placeholder="Nombre del puesto *" value="${esc(p.nombre_identificador)}">` +
        `<select id="pu-tipo" class="swal2-select" style="display:flex;margin:1em auto">${opcionesTipo}</select>` +
        `<select id="pu-conjunto" class="swal2-select" style="display:flex;margin:1em auto">
           <option value="">Selecciona un conjunto *</option>${opcionesConjunto}
         </select>` +
        `<input id="pu-desc" class="swal2-input" placeholder="Descripción (opcional)" value="${esc(p.descripcion)}">` +
        `<select id="pu-estado" class="swal2-select" style="display:flex;margin:1em auto">
           <option value="true" ${p.activo !== false ? 'selected' : ''}>Activo</option>
           <option value="false" ${p.activo === false ? 'selected' : ''}>Inactivo</option>
         </select>`,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Guardar',
      cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const nombre_identificador = document.getElementById('pu-nombre').value.trim()
        const conjunto = document.getElementById('pu-conjunto').value
        if (!nombre_identificador) {
          Swal.showValidationMessage('El nombre del puesto es obligatorio')
          return false
        }
        if (!conjunto) {
          Swal.showValidationMessage('Debes asignar un conjunto al puesto')
          return false
        }
        return {
          nombre_identificador,
          tipo_puesto: document.getElementById('pu-tipo').value,
          conjunto,
          descripcion: document.getElementById('pu-desc').value.trim(),
          activo: document.getElementById('pu-estado').value === 'true'
        }
      }
    })
    return value
  }

  const crearPuesto = async () => {
    const datos = await formularioPuesto()
    if (!datos) return
    try {
      await puestosApi.crear(datos)
      toast('Puesto agregado')
      cargar()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const editarPuesto = async (p) => {
    const datos = await formularioPuesto(p)
    if (!datos) return
    try {
      await puestosApi.actualizar(p._id, datos)
      toast('Puesto actualizado')
      cargar()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const eliminarPuesto = async (p) => {
    const usados = turnos.filter(t => String(t.puesto_vigilancia?._id || t.puesto_vigilancia) === String(p._id)).length
    const conf = await Swal.fire({
      title: '¿Eliminar puesto?',
      text: usados > 0
        ? `"${p.nombre_identificador}" se usa en ${usados} turno(s). Si solo quieres dejar de usarlo, mejor márcalo como inactivo.`
        : `Se eliminará "${p.nombre_identificador}" permanentemente.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    })
    if (!conf.isConfirmed) return

    try {
      await puestosApi.eliminar(p._id)
      setPuestos(prev => prev.filter(x => x._id !== p._id))
      toast('Puesto eliminado')
    } catch (err) {
      Swal.fire('No se pudo eliminar', err.message, 'error')
    }
  }

  // ---------------- Conjuntos ----------------
  const formularioConjunto = async (c = {}) => {
    const { value } = await Swal.fire({
      title: c._id ? 'Editar conjunto' : 'Nuevo conjunto',
      html:
        `<input id="cj-nombre" class="swal2-input" placeholder="Nombre del conjunto *" value="${esc(c.nombre_conjunto)}">` +
        `<input id="cj-nit" class="swal2-input" placeholder="NIT" value="${esc(c.nit)}">` +
        `<input id="cj-dir" class="swal2-input" placeholder="Dirección *" value="${esc(c.direccion)}">` +
        `<input id="cj-correo" class="swal2-input" placeholder="Correo electrónico" value="${esc(c.correo_electronico)}">` +
        `<input id="cj-tel" class="swal2-input" placeholder="Teléfono" value="${esc(c.telefono?.numero)}">` +
        `<select id="cj-estado" class="swal2-select" style="display:flex;margin:1em auto">
           <option value="true" ${c.activo !== false ? 'selected' : ''}>Activo</option>
           <option value="false" ${c.activo === false ? 'selected' : ''}>Inactivo</option>
         </select>`,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Guardar',
      cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const nombre_conjunto = document.getElementById('cj-nombre').value.trim()
        const direccion = document.getElementById('cj-dir').value.trim()
        if (!nombre_conjunto || !direccion) {
          Swal.showValidationMessage('Nombre del conjunto y dirección son obligatorios')
          return false
        }
        const telNum = document.getElementById('cj-tel').value.trim()
        return {
          nombre_conjunto,
          nit: document.getElementById('cj-nit').value.trim() || undefined,
          direccion,
          correo_electronico: document.getElementById('cj-correo').value.trim() || '',
          telefono: telNum ? { tipo: 'fijo', numero: telNum } : undefined,
          activo: document.getElementById('cj-estado').value === 'true'
        }
      }
    })
    return value
  }

  const crearConjunto = async () => {
    const datos = await formularioConjunto()
    if (!datos) return
    try {
      await conjuntosApi.crear(datos)
      toast('Conjunto agregado')
      cargar()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const editarConjunto = async (c) => {
    const datos = await formularioConjunto(c)
    if (!datos) return
    try {
      const actualizado = await conjuntosApi.actualizar(c._id, datos)
      setConjuntos(prev => prev.map(x => x._id === c._id ? actualizado : x))
      toast('Conjunto actualizado')
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const eliminarConjunto = async (c) => {
    const conf = await Swal.fire({
      title: '¿Eliminar conjunto?',
      text: `Se eliminará "${c.nombre_conjunto}" permanentemente.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    })
    if (!conf.isConfirmed) return

    try {
      await conjuntosApi.eliminar(c._id)
      setConjuntos(prev => prev.filter(x => x._id !== c._id))
      toast('Conjunto eliminado')
      cargar()
    } catch (err) {
      Swal.fire('No se pudo eliminar', err.message, 'error')
    }
  }

  // ---------------- Parqueaderos ----------------
  const placasFijas = useMemo(() => new Set(vehiculos.filter(v => v.activo !== false).map(v => placaNorm(v.placa))), [vehiculos])
  const placasDentro = useMemo(() => new Set(dentro.map(a => placaNorm(a.vehiculo?.placa))), [dentro])
  const dentroVisitantes = useMemo(() => dentro.filter(a => !placasFijas.has(placaNorm(a.vehiculo?.placa))), [dentro, placasFijas])
  const dentroFijos = useMemo(() => dentro.filter(a => placasFijas.has(placaNorm(a.vehiculo?.placa))), [dentro, placasFijas])
  const ocupados = dentroVisitantes.length
  const disponibles = cupo === null ? null : Math.max(cupo - ocupados, 0)
  const lleno = cupo !== null && ocupados >= cupo

  const guardarCupo = async (valor) => {
    try {
      const res = await parqueaderosApi.updateConfig(valor)
      setCupo(res?.cupo_visitantes ?? null)
      toast(valor === null ? 'Límite quitado' : 'Límite actualizado')
      return true
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
      return false
    }
  }

  const configurarCupo = async () => {
    const r = await Swal.fire({
      title: 'Límite de parqueaderos para visitantes',
      text: 'Máximo de vehículos de visitantes que pueden estar dentro al mismo tiempo. Los vehículos fijos no cuentan.',
      input: 'number',
      inputValue: cupo ?? '',
      inputAttributes: { min: 0, step: 1 },
      inputPlaceholder: 'Ej: 20',
      showCancelButton: true,
      confirmButtonText: 'Guardar',
      cancelButtonText: 'Cancelar',
      inputValidator: (v) => {
        const n = Number(v)
        if (v === '' || !Number.isInteger(n) || n < 0 || n > 9999) return 'Escribe un número entero entre 0 y 9999'
      }
    })
    if (!r.isConfirmed) return
    const nuevo = Number(r.value)
    const ok = await guardarCupo(nuevo)
    if (ok && nuevo < ocupados) {
      Swal.fire('Límite por debajo de la ocupación', `Ahora hay ${ocupados} vehículo(s) de visitantes dentro y el límite es ${nuevo}. No entrarán más hasta que salgan.`, 'info')
    }
  }

  const quitarCupo = async () => {
    const r = await Swal.fire({
      title: '¿Quitar el límite?',
      text: 'Los vigilantes podrán registrar vehículos de visitantes sin restricción de cupo.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, quitar límite',
      cancelButtonText: 'Cancelar'
    })
    if (r.isConfirmed) await guardarCupo(null)
  }

  // ---------------- Vehículos fijos ----------------
  const formularioVehiculo = async (v = {}) => {
    const tiposHtml = TIPOS_VEHICULO.map(t => `<option value="${esc(t)}" ${v.tipo === t ? 'selected' : ''}>${esc(t)}</option>`).join('')
    const { value } = await Swal.fire({
      title: v._id ? 'Editar vehículo fijo' : 'Nuevo vehículo fijo',
      html:
        `<input id="vf-placa" class="swal2-input" placeholder="Placa * (Ej: ABC123)" maxlength="10" value="${esc(v.placa)}">` +
        `<select id="vf-tipo" class="swal2-select" style="display:flex;margin:1em auto">${tiposHtml}</select>` +
        `<input id="vf-prop" class="swal2-input" placeholder="Propietario *" value="${esc(v.propietario)}">` +
        `<input id="vf-destino" class="swal2-input" placeholder="Destino (Ej: Torre 2 · Apto 501)" value="${esc(v.destino)}">` +
        `<input id="vf-parq" class="swal2-input" placeholder="Parqueadero asignado (Ej: P-14)" value="${esc(v.parqueadero)}">` +
        `<select id="vf-estado" class="swal2-select" style="display:flex;margin:1em auto">
           <option value="true" ${v.activo !== false ? 'selected' : ''}>Activo</option>
           <option value="false" ${v.activo === false ? 'selected' : ''}>Inactivo</option>
         </select>`,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Guardar',
      cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const placa = document.getElementById('vf-placa').value.trim().toUpperCase()
        const propietario = document.getElementById('vf-prop').value.trim()
        const norm = placaNorm(placa)
        if (norm.length < 5 || norm.length > 7) {
          Swal.showValidationMessage('La placa debe tener entre 5 y 7 letras o números')
          return false
        }
        if (!propietario) {
          Swal.showValidationMessage('El propietario es obligatorio')
          return false
        }
        if (vehiculos.some(x => x._id !== v._id && placaNorm(x.placa) === norm)) {
          Swal.showValidationMessage('Ya existe un vehículo fijo con esa placa')
          return false
        }
        return {
          placa,
          tipo: document.getElementById('vf-tipo').value,
          propietario,
          destino: document.getElementById('vf-destino').value.trim(),
          parqueadero: document.getElementById('vf-parq').value.trim(),
          activo: document.getElementById('vf-estado').value === 'true',
          es_fijo: true
        }
      }
    })
    return value
  }

  const crearVehiculo = async () => {
    const datos = await formularioVehiculo()
    if (!datos) return
    try {
      await vehiculosApi.crear(datos)
      toast('Vehículo fijo agregado')
      cargar()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const editarVehiculo = async (v) => {
    const datos = await formularioVehiculo(v)
    if (!datos) return
    try {
      const actualizado = await vehiculosApi.actualizar(v._id, datos)
      setVehiculos(prev => prev.map(x => x._id === v._id ? actualizado : x))
      toast('Vehículo actualizado')
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const eliminarVehiculo = async (v) => {
    const conf = await Swal.fire({
      title: '¿Eliminar vehículo fijo?',
      text: `Se eliminará la placa ${v.placa} (${v.propietario}).`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    })
    if (!conf.isConfirmed) return

    try {
      await vehiculosApi.eliminar(v._id)
      setVehiculos(prev => prev.filter(x => x._id !== v._id))
      toast('Vehículo eliminado')
    } catch (err) {
      Swal.fire('No se pudo eliminar', err.message, 'error')
    }
  }

  const vehiculosVisibles = useMemo(() => {
    const q = busquedaVehiculo.trim().toLowerCase()
    const qp = placaNorm(busquedaVehiculo)
    return vehiculos.filter(v =>
      `${v.placa || ''} ${v.propietario || ''} ${v.destino || ''} ${v.parqueadero || ''}`.toLowerCase().includes(q) ||
      (qp && placaNorm(v.placa).includes(qp)))
  }, [vehiculos, busquedaVehiculo])

  const usuariosVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return usuarios.filter(u =>
      (filtroRol === 'Todos' || u.rol === filtroRol) &&
      `${u.nombre || ''} ${u.apellido || ''} ${u.correo || ''}`.toLowerCase().includes(q))
  }, [usuarios, busqueda, filtroRol])

  const conjuntosVisibles = useMemo(() => {
    const q = busquedaConjunto.trim().toLowerCase()
    return conjuntos.filter(c => `${c.nombre_conjunto || ''} ${c.nit || ''} ${c.direccion || ''} ${c.correo_electronico || ''}`.toLowerCase().includes(q))
  }, [conjuntos, busquedaConjunto])

  const puestosVisibles = useMemo(() => {
    const q = busquedaPuesto.trim().toLowerCase()
    return puestos.filter(p => `${p.nombre_identificador || ''} ${p.tipo_puesto || ''} ${p.descripcion || ''} ${conjuntoNombre(p.conjunto)}`.toLowerCase().includes(q))
  }, [puestos, busquedaPuesto, conjuntos])

  const turnosVisibles = useMemo(() => {
    const q = busquedaTurno.trim().toLowerCase()
    return turnos.filter(t => {
      const est = estadoTurno(t)
      const estOk = filtroTurno === 'todos'
        || (filtroTurno === 'cerrados' && est === 'cerrado')
        || (filtroTurno === 'por_cerrar' && est === 'terminado')
        || (filtroTurno === 'abiertos' && est !== 'cerrado')
      const fecOk = !filtroFechaTurno || dia(t.fecha) === filtroFechaTurno
      const txtOk = !q || `${nombreDe(t.empleado)} ${t.puesto_vigilancia?.nombre_identificador || ''} ${t.asignado_por || ''}`.toLowerCase().includes(q)
      return estOk && fecOk && txtOk
    })
  }, [turnos, filtroTurno, filtroFechaTurno, busquedaTurno])

  const turnosAbiertos = turnos.filter(t => t.estado !== 'cerrado' && t.estado !== 'cancelado').length
  const turnosPorCerrar = turnos.filter(t => estadoTurno(t) === 'terminado').length

  const btnTab = (id, texto) => (
    <button className={`btn ${tab === id ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setTab(id)}>{texto}</button>
  )

  return (
    <div className="role-panel">
      <div className="dashboard-heading">
        <div>
          <span className="eyebrow">ADMINISTRACIÓN</span>
          <h1>Panel de Administrador</h1>
          <p className="text-muted mb-0">Control de cuentas, turnos, puestos, conjuntos, información laboral y comunicación con el supervisor en CentralGuard.</p>
        </div>
        <button className="btn btn-dark rounded-pill px-4 btn-refresh" onClick={cargar} disabled={cargando} title="Volver a consultar usuarios, turnos, puestos y demás datos">
          <i className={`bi bi-arrow-clockwise me-2 ${cargando ? 'spin' : ''}`}></i>
          {cargando ? 'Actualizando...' : 'Actualizar datos'}
        </button>
      </div>

      {error && <div className="alert alert-warning border-0 shadow-sm">{error}</div>}

      <div className="stats-grid">
        <div className="stat-card"><span className="stat-icon"></span><div><small>Usuarios</small><strong>{usuarios.length}</strong></div></div>
        <div className="stat-card"><span className="stat-icon"></span><div><small>Turnos abiertos</small><strong>{turnosAbiertos}</strong></div></div>
        <div className="stat-card"><span className="stat-icon"></span><div><small>Puestos</small><strong>{puestos.length}</strong></div></div>
        <div className="stat-card"><span className="stat-icon"></span><div><small>Conjuntos</small><strong>{conjuntos.length}</strong></div></div>
        <div className="stat-card"><span className="stat-icon"></span><div><small>Parq. visitantes</small><strong>{ocupados} / {cupo ?? '∞'}</strong></div></div>
        <div className="stat-card"><span className="stat-icon"></span><div><small>Vehículos fijos</small><strong>{vehiculos.length}</strong></div></div>
      </div>

      <div className="admin-tabs d-flex gap-2 my-3 flex-wrap">
        {btnTab('usuarios', 'Cuentas')}
        {btnTab('turnos', `Turnos${turnosPorCerrar ? ` (${turnosPorCerrar} por cerrar)` : ''}`)}
        {btnTab('puestos', 'Puestos')}
        {btnTab('parqueaderos', lleno ? 'Parqueaderos (llenos)' : 'Parqueaderos')}
        {btnTab('vehiculos', 'Vehículos fijos')}
        {btnTab('conjuntos', 'Conjuntos')}
        {btnTab('personal', 'Información laboral')}
        {btnTab('chat', 'Chat con Supervisor')}
      </div>

      {tab === 'usuarios' && (
        <div className="panel-card">
          <div className="panel-toolbar">
            <div>
              <h3>Usuarios del sistema</h3>
              <p>Consulta y administración de las cuentas registradas.</p>
            </div>
            <div className="toolbar-actions d-flex gap-2 flex-wrap">
              <select className="form-select" style={{ width: 'auto' }} value={filtroRol} onChange={e => setFiltroRol(e.target.value)}>
                <option value="Todos">Todos los roles</option>
                <option value="administrador">Administrador</option>
                <option value="supervisor">Supervisor</option>
                <option value="vigilante">Vigilante</option>
              </select>
              <CampoBusqueda value={busqueda} onChange={setBusqueda} etiqueta="Buscar usuario" ayuda="Escribe un nombre, apellido o correo" placeholder="Ej: Juan Pérez" />
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Documento</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {usuariosVisibles.map((u) => (
                  <tr key={u._id}>
                    <td className="fw-semibold">{nombreDe(u)}</td>
                    <td>{u.correo || '—'}</td>
                    <td><span className="badge rounded-pill text-bg-light border text-capitalize">{u.rol || 'vigilante'}</span></td>
                    <td><span className={`badge ${claseEstadoCuenta(estadoDe(u))}`}>{estadoDe(u)}</span></td>
                    <td className="text-muted">{u.documento?.numero || '—'}</td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-outline-info me-2" onClick={() => verCuenta(u)}>👁 Ver</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => eliminarCuenta(u)}>🗑️ Eliminar</button>
                    </td>
                  </tr>
                ))}
                {!usuariosVisibles.length && <tr><td colSpan="6" className="text-center py-4">No hay usuarios para mostrar.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'turnos' && (
        <div className="panel-card">
          <div className="panel-toolbar">
            <div>
              <h3>Turnos programados</h3>
              <p>El vigilante acepta y termina su turno. Cuando aparezca como Terminado, revísalo y ciérralo.</p>
            </div>
          </div>

          <div className="filters-bar mb-3">
            <div>
              <label>Mostrar</label>
              <select className="form-select form-select-sm" value={filtroTurno} onChange={e => setFiltroTurno(e.target.value)}>
                <option value="abiertos">Abiertos</option>
                <option value="por_cerrar">Terminados (por cerrar)</option>
                <option value="cerrados">Cerrados</option>
                <option value="todos">Todos</option>
              </select>
            </div>
            <div>
              <label>Fecha</label>
              <input type="date" className="form-control form-control-sm" value={filtroFechaTurno} onChange={e => setFiltroFechaTurno(e.target.value)} />
            </div>
            <div>
              <CampoBusqueda value={busquedaTurno} onChange={setBusquedaTurno} etiqueta="Buscar turno" ayuda="Por vigilante, puesto o supervisor" placeholder="Ej: Carlos, Portería" />
            </div>
            <button className="btn btn-outline-secondary btn-sm align-self-end" onClick={() => { setFiltroTurno('abiertos'); setFiltroFechaTurno(''); setBusquedaTurno('') }}>
              Limpiar filtros
            </button>
          </div>

          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>Fecha</th><th>Horario</th><th>Vigilante</th><th>Puesto</th><th>Conjunto</th><th>Estado</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {turnosVisibles.map(t => {
                  const est = ETIQUETA_TURNO[estadoTurno(t)]
                  return (
                    <tr key={t._id}>
                      <td>{dia(t.fecha)}</td>
                      <td>{hora(t.hora_inicio)} - {hora(t.hora_fin)}</td>
                      <td className="fw-semibold">{nombreDe(t.empleado)}</td>
                      <td>{t.puesto_vigilancia?.nombre_identificador || '—'}</td>
                      <td>{t.conjunto?.nombre_conjunto || '—'}</td>
                      <td><span className={`badge ${est.clase}`}>{est.texto}</span></td>
                      <td className="text-end">
                        <button className="btn btn-sm btn-outline-info me-2" onClick={() => verDetalle(t)}>👁 Detalle</button>
                        {t.estado === 'cerrado' ? (
                          <button className="btn btn-sm btn-outline-secondary" onClick={() => reabrirTurno(t)}>↺ Reabrir</button>
                        ) : estadoTurno(t) === 'terminado' ? (
                          <button className="btn btn-sm btn-success" onClick={() => cerrarTurno(t)}>✓ Cerrar turno</button>
                        ) : (
                          <button className="btn btn-sm btn-outline-warning" onClick={() => cerrarTurno(t)} title="El vigilante todavía no terminó este turno">Forzar cierre</button>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {!turnosVisibles.length && (
                  <tr><td colSpan="7" className="text-center py-4">{cargando ? 'Cargando...' : 'No hay turnos para mostrar.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'puestos' && (
        <div className="panel-card">
          <div className="panel-toolbar">
            <div>
              <h3>Gestión de puestos</h3>
              <p>Puestos de trabajo disponibles para programar turnos.</p>
            </div>
            <div className="toolbar-actions d-flex gap-2 flex-wrap">
              <CampoBusqueda value={busquedaPuesto} onChange={setBusquedaPuesto} etiqueta="Buscar puesto" ayuda="Por nombre, tipo, descripción o conjunto" placeholder="Ej: Portería principal" />
              <button className="btn btn-success" onClick={crearPuesto}>+ Agregar Puesto</button>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>Puesto</th><th>Tipo</th><th>Conjunto</th><th>Descripción</th><th>Estado</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {puestosVisibles.map(p => (
                  <tr key={p._id}>
                    <td className="fw-semibold">{p.nombre_identificador}</td>
                    <td>{p.tipo_puesto || '—'}</td>
                    <td>{conjuntoNombre(p.conjunto)}</td>
                    <td>{p.descripcion || '—'}</td>
                    <td><span className={`badge ${p.activo === false ? 'bg-secondary' : 'bg-success'}`}>{p.activo === false ? 'inactivo' : 'activo'}</span></td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-outline-warning me-2" onClick={() => editarPuesto(p)}>✏️ Editar</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => eliminarPuesto(p)}>🗑️ Eliminar</button>
                    </td>
                  </tr>
                ))}
                {!puestosVisibles.length && (
                  <tr><td colSpan="6" className="text-center py-4">{cargando ? 'Cargando...' : 'No hay puestos registrados.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'conjuntos' && (
        <div className="panel-card">
          <div className="panel-toolbar">
            <div>
              <h3>Gestión de conjuntos</h3>
              <p>Registra, edita y elimina los conjuntos atendidos.</p>
            </div>
            <div className="toolbar-actions d-flex gap-2 flex-wrap">
              <CampoBusqueda value={busquedaConjunto} onChange={setBusquedaConjunto} etiqueta="Buscar conjunto" ayuda="Por nombre, NIT o dirección" placeholder="Ej: Torres del Parque" />
              <button className="btn btn-success" onClick={crearConjunto}>+ Agregar Conjunto</button>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>Nombre</th><th>NIT</th><th>Dirección</th><th>Correo</th><th>Teléfono</th><th>Estado</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {conjuntosVisibles.map(c => (
                  <tr key={c._id}>
                    <td className="fw-semibold">{c.nombre_conjunto}</td>
                    <td>{c.nit || '—'}</td>
                    <td>{c.direccion || '—'}</td>
                    <td>{c.correo_electronico || '—'}</td>
                    <td>{c.telefono?.numero || '—'}</td>
                    <td><span className={`badge ${c.activo === false ? 'bg-secondary' : 'bg-success'}`}>{c.activo === false ? 'inactivo' : 'activo'}</span></td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-outline-warning me-2" onClick={() => editarConjunto(c)}>✏️ Editar</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => eliminarConjunto(c)}>🗑️ Eliminar</button>
                    </td>
                  </tr>
                ))}
                {!conjuntosVisibles.length && (
                  <tr><td colSpan="7" className="text-center py-4">{cargando ? 'Cargando...' : 'No hay conjuntos registrados.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'personal' && (
        <div className="panel-card">
          <div className="panel-toolbar">
            <div>
              <h3>Información Laboral de Trabajadores</h3>
              <p>Datos laborales e historial de personal registrado en CentralGuard.</p>
            </div>
            <button className="btn btn-success" onClick={crearEmpleado}>+ Agregar Empleado</button>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>Documento</th><th>Nombre</th><th>Cargo / Rol</th><th>Teléfono</th><th>Ingreso</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {usuarios.map((p) => (
                  <tr key={p._id}>
                    <td>{p.documento?.numero || '—'}</td>
                    <td className="fw-semibold">{nombreDe(p)}</td>
                    <td><span className="badge bg-secondary text-capitalize">{p.rol}</span></td>
                    <td>{p.telefono?.numero || '—'}</td>
                    <td>{p.createdAt ? String(p.createdAt).slice(0, 10) : '—'}</td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-outline-danger" onClick={() => eliminarCuenta(p)}>🗑️ Eliminar</button>
                    </td>
                  </tr>
                ))}
                {!usuarios.length && <tr><td colSpan="6" className="text-center py-4">No hay personal registrado.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'parqueaderos' && (
        <div className="panel-card">
          <div className="panel-toolbar">
            <div>
              <h3>Parqueaderos de visitantes</h3>
              <p>Define cuántos vehículos de visitantes pueden estar dentro a la vez. Los vehículos fijos no ocupan cupo.</p>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <button className="btn btn-success" onClick={configurarCupo}>{cupo === null ? 'Definir límite' : 'Cambiar límite'}</button>
              {cupo !== null && <button className="btn btn-outline-secondary" onClick={quitarCupo}>Quitar límite</button>}
            </div>
          </div>

          {lleno && <div className="alert alert-danger border-0">Parqueaderos llenos: los vigilantes no podrán registrar más vehículos de visitantes hasta que salga alguno.</div>}

          <div className="stats-grid mb-3">
            <div className="stat-card"><span className="stat-icon"></span><div><small>Límite visitantes</small><strong>{cupo ?? 'Sin límite'}</strong></div></div>
            <div className="stat-card"><span className="stat-icon"></span><div><small>Ocupados</small><strong>{ocupados}</strong></div></div>
            <div className="stat-card"><span className="stat-icon"></span><div><small>Disponibles</small><strong>{disponibles ?? '—'}</strong></div></div>
            <div className="stat-card"><span className="stat-icon"></span><div><small>Fijos dentro</small><strong>{dentroFijos.length}</strong></div></div>
          </div>

          <h5 className="mb-2">Vehículos dentro ahora</h5>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>Placa</th><th>Tipo</th><th>Visitante</th><th>Destino</th><th>Ingreso</th></tr></thead>
              <tbody>
                {dentro.map(a => {
                  const placaStr = a.vehiculo?.placa || ''
                  const nombreVis = a.persona ? `${a.persona.primer_nombre || ''} ${a.persona.primer_apellido || ''}`.trim() : '—'
                  return (
                    <tr key={a._id}>
                      <td><span className="badge bg-dark">{placaStr}</span></td>
                      <td>{placasFijas.has(placaNorm(placaStr)) ? <span className="badge bg-primary">Fijo</span> : <span className="badge bg-secondary">Visitante</span>}</td>
                      <td className="fw-semibold">{nombreVis}</td>
                      <td>{a.apartamento_destino || '—'}</td>
                      <td>{fechaHora(a.hora_entrada)}</td>
                    </tr>
                  )
                })}
                {!dentro.length && <tr><td colSpan="5" className="text-center py-4">{cargando ? 'Cargando...' : 'No hay vehículos dentro en este momento.'}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'vehiculos' && (
        <div className="panel-card">
          <div className="panel-toolbar">
            <div>
              <h3>Vehículos fijos</h3>
              <p>Vehículos de residentes o del personal. Al ingresar su placa, el vigilante ve los datos del propietario y no ocupan cupo de visitantes.</p>
            </div>
            <div className="toolbar-actions d-flex gap-2 flex-wrap">
              <CampoBusqueda value={busquedaVehiculo} onChange={setBusquedaVehiculo} etiqueta="Buscar vehículo" ayuda="Por placa, propietario, destino o parqueadero" placeholder="Ej: ABC123" />
              <button className="btn btn-success" onClick={crearVehiculo}>+ Agregar Vehículo</button>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>Placa</th><th>Propietario</th><th>Destino</th><th>Parqueadero</th><th>Estado</th><th>En el conjunto</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {vehiculosVisibles.map(v => (
                  <tr key={v._id}>
                    <td><span className="badge bg-dark">{v.placa}</span></td>
                    <td className="fw-semibold">{v.propietario || '—'}</td>
                    <td>{v.destino || '—'}</td>
                    <td>{v.parqueadero || '—'}</td>
                    <td><span className={`badge ${v.activo === false ? 'bg-secondary' : 'bg-success'}`}>{v.activo === false ? 'inactivo' : 'activo'}</span></td>
                    <td>{placasDentro.has(placaNorm(v.placa)) ? <span className="badge bg-success">Dentro</span> : <span className="text-muted small">Fuera</span>}</td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-outline-warning me-2" onClick={() => editarVehiculo(v)}>✏️ Editar</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => eliminarVehiculo(v)}>🗑️ Eliminar</button>
                    </td>
                  </tr>
                ))}
                {!vehiculosVisibles.length && (
                  <tr><td colSpan="7" className="text-center py-4">{cargando ? 'Cargando...' : 'No hay vehículos fijos registrados.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'chat' && <AdminChat />}
    </div>
  )
}
