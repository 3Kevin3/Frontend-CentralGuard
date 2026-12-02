import { useCallback, useEffect, useMemo, useState } from 'react'
import { objetosApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'

const diaLocal = (f) => { try { return f ? new Date(f).toLocaleDateString('en-CA') : '' } catch { return '' } }
const ETIQUETA = { en_custodia: 'En custodia', entregado: 'Entregado', descartado: 'Descartado' }

export default function SupervisorObjetosPerdidos() {
  const [objetos, setObjetos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const [filtroEstado, setFiltroEstado] = useState('Todos')
  const [filtroFecha, setFiltroFecha] = useState('')
  const [busqueda, setBusqueda] = useState('')

  const cargar = useCallback(async () => {
    try {
      const data = await objetosApi.listar()
      setError('')
      setObjetos(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
    const t = setInterval(cargar, 15000)
    return () => clearInterval(t)
  }, [cargar])

  const eliminar = async (x) => {
    const r = await Swal.fire({
      title: '¿Eliminar objeto perdido?',
      text: `Se eliminará "${x.nombre_objeto}". Esta acción no se puede deshacer.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return

    try {
      await objetosApi.eliminar(x._id)
      setObjetos(prev => prev.filter(item => item._id !== x._id))
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', timer: 2000, showConfirmButton: false, title: 'Objeto eliminado' })
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return objetos.filter(o => {
      const estOk = filtroEstado === 'Todos' || o.estado === filtroEstado
      const fecOk = !filtroFecha || diaLocal(o.fecha_hallazgo || o.createdAt) === filtroFecha
      const puestoNombre = o.puesto_vigilancia?.nombre_identificador || ''
      const txtOk = !q || `${o.nombre_objeto || ''} ${o.descripcion_detallada || ''} ${puestoNombre} ${o.entregado_a || ''}`.toLowerCase().includes(q)
      return estOk && fecOk && txtOk
    })
  }, [objetos, filtroEstado, filtroFecha, busqueda])

  const enCustodia = objetos.filter(o => o.estado === 'en_custodia').length
  const entregados = objetos.filter(o => o.estado === 'entregado').length

  return (
    <section className="panel-section">
      <div className="panel-card">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
          <div>
            <span className="eyebrow">OBJETOS PERDIDOS</span>
            <h3 className="h5 mb-0">Objetos registrados en custodia</h3>
          </div>
          <div className="d-flex gap-2">
            <span className="badge bg-secondary">Total: {objetos.length}</span>
            <span className="badge bg-warning text-dark">En custodia: {enCustodia}</span>
            <span className="badge bg-success">Entregados: {entregados}</span>
          </div>
        </div>

        {error && <div className="alert alert-warning border-0">{error}</div>}

        <div className="filters-bar mb-3">
          <div>
            <label>Estado</label>
            <select className="form-select form-select-sm" value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}>
              <option value="Todos">Todos</option>
              <option value="en_custodia">En custodia</option>
              <option value="entregado">Entregado</option>
              <option value="descartado">Descartado</option>
            </select>
          </div>
          <div>
            <label>Fecha</label>
            <input type="date" className="form-control form-control-sm" value={filtroFecha} onChange={e => setFiltroFecha(e.target.value)} />
          </div>
          <div>
            <label>Buscar</label>
            <input className="form-control form-control-sm" placeholder="Artículo, puesto o descripción..." value={busqueda} onChange={e => setBusqueda(e.target.value)} />
          </div>
          <button className="btn btn-outline-secondary btn-sm align-self-end" onClick={() => { setFiltroEstado('Todos'); setFiltroFecha(''); setBusqueda('') }}>
            Limpiar filtros
          </button>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr><th>Fecha</th><th>Artículo</th><th>Puesto</th><th>Descripción / Hallazgo</th><th>Estado</th><th>Entregado a</th><th className="text-end">Acciones</th></tr>
            </thead>
            <tbody>
              {visibles.map(o => (
                <tr key={o._id}>
                  <td>{o.fecha_hallazgo ? new Date(o.fecha_hallazgo).toLocaleString() : '—'}</td>
                  <td className="fw-semibold">{o.nombre_objeto}</td>
                  <td>{o.puesto_vigilancia?.nombre_identificador || '—'}</td>
                  <td>{o.descripcion_detallada || 'N/A'}</td>
                  <td><span className={`badge ${o.estado === 'entregado' ? 'bg-success' : o.estado === 'descartado' ? 'bg-secondary' : 'bg-warning text-dark'}`}>{ETIQUETA[o.estado] || o.estado}</span></td>
                  <td>{o.entregado_a || '—'}</td>
                  <td className="text-end">
                    <button className="btn btn-sm btn-outline-danger" onClick={() => eliminar(o)} title="Eliminar (solo administrador)">🗑️</button>
                  </td>
                </tr>
              ))}
              {!visibles.length && (
                <tr><td colSpan="7" className="text-center py-4 text-muted">
                  {cargando ? 'Cargando...' : 'No hay objetos perdidos para mostrar.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
