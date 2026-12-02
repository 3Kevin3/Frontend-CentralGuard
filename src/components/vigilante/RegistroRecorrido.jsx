import { useCallback, useEffect, useState } from 'react'
import { rondasApi, turnosApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'

export default function RegistroRecorrido({ usuario }) {
  const idUsuario = usuario?._id || usuario?.idusuario
  const [rondas, setRondas] = useState([])
  const [turnos, setTurnos] = useState([])
  const [turnoId, setTurnoId] = useState('')
  const [sector, setSector] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [editId, setEditId] = useState(null)

  const cargarRondas = useCallback(async () => {
    if (!idUsuario) return
    try {
      const [rData, tData] = await Promise.all([
        rondasApi.listar(),
        turnosApi.listar({ empleado: idUsuario })
      ])
      setRondas(Array.isArray(rData) ? rData : [])
      const listaTurnos = Array.isArray(tData) ? tData : []
      setTurnos(listaTurnos)
      setTurnoId(prev => {
        if (prev && listaTurnos.some(t => t._id === prev)) return prev
        const activo = listaTurnos.find(t => ['aceptado', 'activo', 'programado'].includes(t.estado)) || listaTurnos[0]
        return activo?._id || ''
      })
    } catch {
      // silencioso
    }
  }, [idUsuario])

  useEffect(() => { cargarRondas() }, [cargarRondas])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!editId && !turnoId) {
      return Swal.fire('Sin turno', 'Necesitas tener un turno asignado para registrar un recorrido.', 'warning')
    }

    const puestos = sector.split(',').map(s => s.trim()).filter(Boolean)
    try {
      if (editId) {
        await rondasApi.actualizar(editId, {
          puestos_validados: puestos,
          observaciones_ronda: observaciones.trim()
        })
        Swal.fire({ icon: 'success', title: '¡Actualizado!', text: 'Ronda modificada con éxito', timer: 1500, showConfirmButton: false })
        setEditId(null)
      } else {
        await rondasApi.crear({
          turno: turnoId,
          hora_marcacion_inicio: new Date().toISOString(),
          hora_marcacion_fin: new Date().toISOString(),
          puestos_validados: puestos,
          observaciones_ronda: observaciones.trim()
        })
        Swal.fire({ icon: 'success', title: '¡Registrado!', text: 'Nueva ronda añadida al sistema', timer: 1500, showConfirmButton: false })
      }
      setSector(''); setObservaciones(''); await cargarRondas()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const prepararEdicion = (item) => {
    setEditId(item._id)
    setSector((item.puestos_validados || []).join(', '))
    setObservaciones(item.observaciones_ronda || '')
  }

  return (
    <div className="p-3 pt-4">
      <h3 className="mb-3"><i className="bi bi-journal-check me-2"></i>Registro de Recorrido</h3>

      <div className="card border-0 shadow-sm rounded-4 mb-4 overflow-hidden">
        <div className="card-body p-4 bg-white">
          <h6 className="fw-bold text-muted text-uppercase mb-3 small tracking-wide">
            <i className="bi bi-plus-circle-fill text-primary me-2"></i>
            {editId ? 'Modificar Registro de Ronda' : 'Nuevo Registro de Recorrido'}
          </h6>
          <form onSubmit={handleSubmit} className="row g-3">
            {!editId && (
              <div className="col-md-3">
                <label className="form-label fw-semibold small text-secondary">Turno</label>
                <select className="form-select bg-light" value={turnoId} onChange={e => setTurnoId(e.target.value)} required>
                  <option value="">Selecciona turno...</option>
                  {turnos.map(t => (
                    <option key={t._id} value={t._id}>
                      {String(t.fecha || '').slice(0, 10)} · {t.puesto_vigilancia?.nombre_identificador || 'Puesto'}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className={editId ? 'col-md-5' : 'col-md-4'}>
              <label className="form-label fw-semibold small text-secondary">Sector o Puestos Recorridos</label>
              <div className="input-group">
                <span className="input-group-text bg-light border-end-0 text-muted"><i className="bi bi-geo-alt-fill"></i></span>
                <input className="form-control bg-light border-start-0 ps-0" placeholder="Ej: Torre 2, Parqueaderos" value={sector} onChange={e => setSector(e.target.value)} required />
              </div>
            </div>
            <div className={editId ? 'col-md-5' : 'col-md-3'}>
              <label className="form-label fw-semibold small text-secondary">Observaciones / Novedades</label>
              <div className="input-group">
                <span className="input-group-text bg-light border-end-0 text-muted"><i className="bi bi-chat-left-text-fill"></i></span>
                <input className="form-control bg-light border-start-0 ps-0" placeholder="Ej: Sin novedades" value={observaciones} onChange={e => setObservaciones(e.target.value)} />
              </div>
            </div>
            <div className="col-md-2 d-flex align-items-end gap-2">
              <button className={`btn w-100 py-2 fw-bold rounded-3 shadow-sm transition-all ${editId ? 'btn-warning text-dark' : 'btn-primary'}`}>
                <i className={`bi ${editId ? 'bi-save' : 'bi-send'} me-2`}></i>
                {editId ? 'Guardar' : 'Registrar'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="bg-light text-secondary border-bottom">
              <tr className="small text-uppercase tracking-wider">
                <th className="py-3 ps-4">Fecha y Hora</th>
                <th className="py-3">Vigilante</th>
                <th className="py-3">Sectores Validados</th>
                <th className="py-3">Observaciones</th>
                <th className="py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="border-0">
              {rondas.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center py-5 text-muted">
                    <i className="bi bi-inbox fs-1 d-block mb-2 text-opacity-50"></i>
                    No hay registros de rondas almacenados.
                  </td>
                </tr>
              ) : (
                rondas.map(r => {
                  const vigNom = r.turno?.empleado ? `${r.turno.empleado.nombre || ''} ${r.turno.empleado.apellido || ''}`.trim() : (usuario?.nombre || 'Vigilante')
                  const sectores = Array.isArray(r.puestos_validados) ? r.puestos_validados.join(', ') : '—'
                  return (
                    <tr key={r._id}>
                      <td className="ps-4 fw-medium text-dark">
                        <i className="bi bi-clock me-2 text-primary"></i>
                        {r.hora_marcacion_inicio ? new Date(r.hora_marcacion_inicio).toLocaleString() : 'Reciente'}
                      </td>
                      <td>
                        <div className="d-flex align-items-center">
                          <div className="bg-primary bg-opacity-10 text-primary fw-bold rounded-circle d-flex align-items-center justify-content-center me-2" style={{ width: '32px', height: '32px', fontSize: '0.85rem' }}>
                            {vigNom.charAt(0).toUpperCase()}
                          </div>
                          <span>{vigNom}</span>
                        </div>
                      </td>
                      <td><span className="badge bg-light text-dark border px-3 py-2 rounded-3 fw-semibold">{sectores || '—'}</span></td>
                      <td className="text-secondary">{r.observaciones_ronda || '—'}</td>
                      <td className="text-center">
                        <button className="btn btn-sm btn-outline-warning rounded-3 px-3 shadow-sm" onClick={() => prepararEdicion(r)}>
                          <i className="bi bi-pencil-square me-1"></i> Editar
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
