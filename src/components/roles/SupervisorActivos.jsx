import { useCallback, useEffect, useMemo, useState } from 'react'
import { equiposApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'

const TIPOS = ['Radio de comunicación', 'Linterna', 'Uniforme', 'Bastón de seguridad', 'Chaleco reflectivo', 'Llaves', 'Dispositivo móvil']
const ESTADOS = ['Nuevo', 'Bueno', 'Regular', 'Dañado', 'En Mantenimiento', 'De Baja']

const nombreDe = (v) => `${v?.nombre || ''} ${v?.apellido || ''}`.trim() || v?.correo || 'Sin nombre'
const idDe = (ref) => (ref && typeof ref === 'object' ? ref._id : ref) || ''

export default function SupervisorActivos({ vigilantes = [], usuario }) {
  const [equipos, setEquipos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [guardando, setGuardando] = useState(false)

  const [tipo, setTipo] = useState(TIPOS[0])
  const [codigo, setCodigo] = useState('')
  const [estado, setEstado] = useState('Nuevo')
  const [asignarA, setAsignarA] = useState('')
  const [observaciones, setObservaciones] = useState('')

  const [filtroVig, setFiltroVig] = useState('Todos')
  const [busqueda, setBusqueda] = useState('')

  const supervisor = usuario?.nombre || 'Supervisor'

  const cargar = useCallback(async () => {
    try {
      const data = await equiposApi.listar()
      setErrorCarga('')
      setEquipos(Array.isArray(data) ? data : [])
    } catch (error) {
      setErrorCarga(error.message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => { cargar() }, [cargar])

  const agregar = async (e) => {
    e.preventDefault()
    const vig = vigilantes.find(v => String(v._id) === String(asignarA))

    setGuardando(true)
    try {
      await equiposApi.crear({
        nombre_activo: tipo,
        serial_unico: codigo.trim() || undefined,
        estado,
        observaciones: observaciones.trim(),
        asignado_a: vig ? vig._id : null,
        asignado_por: vig ? supervisor : null
      })

      setCodigo(''); setEstado('Nuevo'); setAsignarA(''); setObservaciones('')
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', timer: 2000, showConfirmButton: false, title: 'Equipo agregado al inventario' })
      cargar()
    } catch (error) {
      Swal.fire('Error', error.message, 'error')
    } finally {
      setGuardando(false)
    }
  }

  const cambiarEstado = async (eq, nuevo) => {
    try {
      const actualizado = await equiposApi.actualizar(eq._id, { estado: nuevo })
      setEquipos(prev => prev.map(x => x._id === eq._id ? actualizado : x))
    } catch (error) {
      Swal.fire('Error', error.message, 'error')
    }
  }

  const reasignar = async (eq, idStr) => {
    const vig = vigilantes.find(v => String(v._id) === idStr)
    const cambios = vig
      ? { asignado_a: vig._id, asignado_por: supervisor }
      : { asignado_a: null, asignado_por: null }

    try {
      const actualizado = await equiposApi.actualizar(eq._id, cambios)
      setEquipos(prev => prev.map(x => x._id === eq._id ? actualizado : x))
    } catch (error) {
      Swal.fire('Error', error.message, 'error')
    }
  }

  const eliminar = async (eq) => {
    const r = await Swal.fire({
      title: '¿Eliminar del inventario?',
      text: `Se eliminará "${eq.nombre_activo}${eq.serial_unico ? ' ' + eq.serial_unico : ''}" permanentemente.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return
    try {
      await equiposApi.eliminar(eq._id)
      setEquipos(prev => prev.filter(x => x._id !== eq._id))
    } catch (error) {
      Swal.fire('Error', error.message, 'error')
    }
  }

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return equipos.filter(eq => {
      const aid = idDe(eq.asignado_a)
      const vigOk = filtroVig === 'Todos'
        || (filtroVig === 'sin' ? !aid : String(aid) === filtroVig)
      const textoOk = !q || `${eq.nombre_activo || ''} ${eq.serial_unico || ''} ${eq.observaciones || ''}`.toLowerCase().includes(q)
      return vigOk && textoOk
    })
  }, [equipos, filtroVig, busqueda])

  const asignados = equipos.filter(e => idDe(e.asignado_a)).length
  const danados = equipos.filter(e => e.estado === 'Dañado').length

  return (
    <section className="panel-section">
      <div className="panel-card mb-4">
        <span className="eyebrow">INVENTARIO</span>
        <h3 className="h5 mb-3">Agregar equipo</h3>

        <form onSubmit={agregar}>
          <div className="row g-3">
            <div className="col-md-3">
              <label className="form-label fw-semibold">Tipo de equipo</label>
              <select className="form-select" value={tipo} onChange={e => setTipo(e.target.value)}>
                {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold">Serial / Código (opcional)</label>
              <input className="form-control" placeholder="Ej: RAD-003 (auto si vacío)" value={codigo} onChange={e => setCodigo(e.target.value)} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-semibold">Estado</label>
              <select className="form-select" value={estado} onChange={e => setEstado(e.target.value)}>
                {ESTADOS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">Asignar a</label>
              <select className="form-select" value={asignarA} onChange={e => setAsignarA(e.target.value)}>
                <option value="">Sin asignar (bodega)</option>
                {vigilantes.map(v => <option key={v._id} value={v._id}>{nombreDe(v)}</option>)}
              </select>
            </div>
            <div className="col-md-9">
              <label className="form-label fw-semibold">Observaciones (opcional)</label>
              <input className="form-control" placeholder="Detalles adicionales del activo..." value={observaciones} onChange={e => setObservaciones(e.target.value)} />
            </div>
            <div className="col-md-3 d-flex align-items-end justify-content-end">
              <button type="submit" className="btn btn-primary px-4 w-100" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Agregar equipo'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="panel-card">
        <span className="eyebrow">GESTIÓN DE ACTIVOS</span>
        <h3 className="h5 mb-3">Inventario y asignaciones</h3>

        {errorCarga && <div className="alert alert-warning border-0">{errorCarga}</div>}

        <div className="filters-bar mb-3">
          <div>
            <label>Asignado a</label>
            <select className="form-select form-select-sm" value={filtroVig} onChange={e => setFiltroVig(e.target.value)}>
              <option value="Todos">Todos</option>
              <option value="sin">Sin asignar (bodega)</option>
              {vigilantes.map(v => <option key={v._id} value={String(v._id)}>{nombreDe(v)}</option>)}
            </select>
          </div>
          <div>
            <label>Buscar</label>
            <input className="form-control form-control-sm" placeholder="Equipo o serial..." value={busqueda} onChange={e => setBusqueda(e.target.value)} />
          </div>
          <div className="d-flex gap-2 align-items-end">
            <span className="badge bg-secondary">Total: {equipos.length}</span>
            <span className="badge bg-success">Asignados: {asignados}</span>
            <span className="badge bg-danger">Dañados: {danados}</span>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr><th>Equipo</th><th>Serial</th><th>Estado</th><th>Asignado a</th><th>Entrega</th><th className="text-end">Acciones</th></tr>
            </thead>
            <tbody>
              {visibles.map(eq => {
                const valorAsignado = String(idDe(eq.asignado_a) || '')
                const enLista = vigilantes.some(v => String(v._id) === valorAsignado)
                const nombreAsig = eq.asignado_a && typeof eq.asignado_a === 'object' ? nombreDe(eq.asignado_a) : ''
                return (
                  <tr key={eq._id}>
                    <td className="fw-semibold">{eq.nombre_activo}</td>
                    <td><code>{eq.serial_unico || '—'}</code></td>
                    <td style={{ minWidth: 135 }}>
                      <select className="form-select form-select-sm" value={eq.estado || 'Bueno'} onChange={e => cambiarEstado(eq, e.target.value)}>
                        {ESTADOS.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td style={{ minWidth: 200 }}>
                      <select className="form-select form-select-sm" value={valorAsignado} onChange={e => reasignar(eq, e.target.value)}>
                        <option value="">Sin asignar (bodega)</option>
                        {!enLista && valorAsignado && <option value={valorAsignado}>{nombreAsig || 'Usuario ' + valorAsignado}</option>}
                        {vigilantes.map(v => <option key={v._id} value={v._id}>{nombreDe(v)}</option>)}
                      </select>
                    </td>
                    <td>{eq.fecha_entrega ? String(eq.fecha_entrega).slice(0, 10) : '—'}</td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-outline-danger" onClick={() => eliminar(eq)} title="Eliminar equipo">🗑️</button>
                    </td>
                  </tr>
                )
              })}
              {!visibles.length && (
                <tr><td colSpan="6" className="text-center py-4 text-muted">
                  {cargando ? 'Cargando...' : 'No hay equipos para mostrar.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
