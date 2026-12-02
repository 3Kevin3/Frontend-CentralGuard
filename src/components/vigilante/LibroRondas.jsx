import { useCallback, useEffect, useRef, useState } from 'react'
import { turnosApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'

const ESTADO = {
  programado: { texto: 'Programado', clase: 'bg-secondary' },
  aceptado: { texto: 'En curso', clase: 'bg-info text-dark' },
  activo: { texto: 'En curso', clase: 'bg-info text-dark' },
  terminado: { texto: 'Terminado', clase: 'bg-success' },
  finalizado: { texto: 'Terminado', clase: 'bg-success' },
  cerrado: { texto: 'Cerrado', clase: 'bg-dark' },
  cancelado: { texto: 'Cancelado', clase: 'bg-danger' }
}

const dia = (f) => String(f || '').slice(0, 10)
const hora = (h) => {
  if (!h) return '—'
  try {
    return new Date(h).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })
  } catch {
    return String(h).slice(0, 5)
  }
}
const horaLocal = (f) => f ? new Date(f).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true }) : ''

export default function LibroRondas({ usuario }) {
  const idUsuario = usuario?._id || usuario?.idusuario
  const [turnos, setTurnos] = useState([])
  const [error, setError] = useState('')
  const hoyStr = new Date().toLocaleDateString('en-CA')
  const conocidosRef = useRef(null)

  const cargarTurnos = useCallback(async () => {
    if (!idUsuario) return
    try {
      const data = await turnosApi.listar({ empleado: idUsuario })
      const lista = (Array.isArray(data) ? data : [])
        .filter(t => dia(t.fecha) >= hoyStr || ['aceptado', 'activo'].includes(t.estado))
        .sort((a, b) => new Date(a.fecha) - new Date(b.fecha))

      if (conocidosRef.current !== null) {
        const nuevos = lista.filter(t => !conocidosRef.current.has(t._id) && t.estado === 'programado')
        if (nuevos.length > 0) {
          Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: 'Tu supervisor te asignó un nuevo turno', timer: 4000, showConfirmButton: false })
        }
      }
      conocidosRef.current = new Set(lista.map(t => t._id))
      setError('')
      setTurnos(lista)
    } catch (err) {
      setError('No se pudieron cargar los turnos: ' + err.message)
    }
  }, [idUsuario, hoyStr])

  useEffect(() => {
    if (!idUsuario) return
    cargarTurnos()
    const t = setInterval(cargarTurnos, 15000)
    return () => clearInterval(t)
  }, [idUsuario, cargarTurnos])

  const formatoFecha = (f) => {
    try {
      return new Date(dia(f) + 'T00:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
    } catch { return dia(f) }
  }

  const aceptar = async (t) => {
    const r = await Swal.fire({
      title: '¿Aceptar este turno?',
      text: `${formatoFecha(t.fecha)} · ${hora(t.hora_inicio)} - ${hora(t.hora_fin)} · ${t.puesto_vigilancia?.nombre_identificador || 'Puesto'}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, aceptar',
      cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return
    try {
      const actualizado = await turnosApi.aceptar(t._id)
      setTurnos(prev => prev.map(x => x._id === t._id ? actualizado : x))
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Turno aceptado. ¡Buen servicio!', timer: 2500, showConfirmButton: false })
    } catch (err) {
      await cargarTurnos()
      Swal.fire('Aviso', err.message, 'info')
    }
  }

  const terminar = async (t) => {
    const r = await Swal.fire({
      title: '¿Terminar este turno?',
      text: `${formatoFecha(t.fecha)} · ${hora(t.hora_inicio)} - ${hora(t.hora_fin)} · ${t.puesto_vigilancia?.nombre_identificador || 'Puesto'}`,
      input: 'textarea',
      inputLabel: 'Nota de entrega del puesto (opcional)',
      inputPlaceholder: 'Ej: Entregué el puesto sin novedades',
      showCancelButton: true,
      confirmButtonText: 'Sí, terminar turno',
      cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return
    try {
      const actualizado = await turnosApi.finalizar(t._id, {
        estado: 'terminado',
        nota_terminado: (r.value || '').trim() || null
      })
      setTurnos(prev => prev.map(x => x._id === t._id ? actualizado : x))
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Turno terminado. El administrador lo revisará y cerrará.', timer: 2500, showConfirmButton: false })
    } catch (err) {
      await cargarTurnos()
      Swal.fire('Aviso', err.message, 'info')
    }
  }

  return (
    <div className="p-4">
      <div className="d-flex align-items-center justify-content-between p-4 mb-4 rounded-4 text-white shadow-sm" style={{ background: 'linear-gradient(135deg, #0d6efd 0%, #0a58ca 100%)' }}>
        <div className="d-flex align-items-center">
          <div className="bg-white bg-opacity-20 p-3 rounded-3 me-3 fs-2 d-flex align-items-center justify-content-center" style={{ width: '60px', height: '60px' }}>
            <i className="bi bi-journal-check"></i>
          </div>
          <div>
            <h3 className="fw-bold mb-0">Libro de Rondas Digital</h3>
            <small className="text-white-50">Control de recorrido y supervisiones en tiempo real</small>
          </div>
        </div>
        <span className="badge bg-white text-primary px-3 py-2 rounded-pill fw-bold shadow-sm">
          <i className="bi bi-patch-check-fill me-1"></i> Módulo Activo
        </span>
      </div>

      <div className="card border-0 shadow-sm rounded-4 mb-4 overflow-hidden">
        <div className="card-body p-4 bg-white">
          <h6 className="fw-bold text-muted text-uppercase mb-3 small tracking-wide">
            <i className="bi bi-calendar-check-fill text-primary me-2"></i>
            Mis turnos asignados
          </h6>

          {error && <div className="alert alert-warning border-0 small">{error}</div>}

          {turnos.length === 0 ? (
            <p className="text-muted small mb-0">No tienes turnos programados por tu supervisor.</p>
          ) : (
            <div className="row g-3">
              {turnos.map(t => {
                const estado = t.estado || 'programado'
                const est = ESTADO[estado] || ESTADO.programado
                const esHoy = dia(t.fecha) === hoyStr
                const esFuturo = dia(t.fecha) > hoyStr
                return (
                  <div className="col-md-6 col-lg-4" key={t._id}>
                    <div className={`border rounded-4 p-3 h-100 text-dark d-flex flex-column ${['aceptado', 'activo'].includes(estado) ? 'border-info bg-info bg-opacity-10' : esHoy ? 'border-primary bg-primary bg-opacity-10' : 'bg-light'}`}>
                      <div className="d-flex justify-content-between align-items-start mb-2 gap-2">
                        <strong className="text-capitalize">{formatoFecha(t.fecha)}</strong>
                        <div className="d-flex gap-1 flex-wrap justify-content-end">
                          {esHoy && estado === 'programado' && <span className="badge bg-primary">HOY</span>}
                          <span className={`badge ${est.clase}`}>{est.texto}</span>
                        </div>
                      </div>
                      <div className="small mb-1"><i className="bi bi-clock me-2 text-primary"></i>{hora(t.hora_inicio)} - {hora(t.hora_fin)}</div>
                      <div className="small mb-1"><i className="bi bi-geo-alt-fill me-2 text-primary"></i>{t.puesto_vigilancia?.nombre_identificador || '—'}</div>
                      {t.conjunto?.nombre_conjunto && <div className="small mb-1"><i className="bi bi-building me-2 text-primary"></i>{t.conjunto.nombre_conjunto}</div>}
                      {t.observaciones && <div className="small text-secondary mt-2"><i className="bi bi-chat-left-text me-2"></i>{t.observaciones}</div>}

                      {t.fecha_aceptacion && <div className="small text-secondary mt-2">Aceptado a las {horaLocal(t.fecha_aceptacion)}</div>}
                      {t.fecha_terminado && <div className="small text-secondary">Terminado a las {horaLocal(t.fecha_terminado)}</div>}

                      <div className="mt-auto pt-3">
                        {estado === 'programado' && (
                          esFuturo
                            ? <small className="text-muted">Podrás aceptarlo el día del turno.</small>
                            : <button className="btn btn-primary btn-sm w-100 fw-bold" onClick={() => aceptar(t)}>✓ Aceptar turno</button>
                        )}
                        {['aceptado', 'activo'].includes(estado) && (
                          <button className="btn btn-success btn-sm w-100 fw-bold" onClick={() => terminar(t)}>■ Terminar turno</button>
                        )}
                        {['terminado', 'finalizado'].includes(estado) && <small className="text-muted">Esperando el cierre del administrador.</small>}
                        {estado === 'cerrado' && <small className="text-muted">Turno cerrado por el administrador.</small>}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
