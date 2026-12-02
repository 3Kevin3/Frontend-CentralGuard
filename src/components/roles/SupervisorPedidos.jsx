import { useCallback, useEffect, useMemo, useState } from 'react'
import { pedidosApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'

const diaLocal = (f) => { try { return f ? new Date(f).toLocaleDateString('en-CA') : '' } catch { return '' } }
const ETIQUETA = { Pendiente: 'En portería', Entregado: 'Entregado', Devuelto: 'Devuelto', Cancelado: 'Cancelado' }

export default function SupervisorPedidos() {
  const [pedidos, setPedidos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const [filtroEstado, setFiltroEstado] = useState('Todos')
  const [filtroFecha, setFiltroFecha] = useState('')
  const [busqueda, setBusqueda] = useState('')

  const cargar = useCallback(async () => {
    try {
      const data = await pedidosApi.listar()
      setError('')
      setPedidos(Array.isArray(data) ? data : [])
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

  const cambiarEstado = async (p, nuevoEstado) => {
    try {
      const actualizado = await pedidosApi.actualizar(p._id, { estado: nuevoEstado })
      setPedidos(prev => prev.map(item => item._id === p._id ? actualizado : item))
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', timer: 1800, showConfirmButton: false, title: 'Estado actualizado' })
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const eliminar = async (x) => {
    const r = await Swal.fire({
      title: '¿Eliminar pedido?',
      text: `Se eliminará "${x.nombre_pedido}". Esta acción no se puede deshacer.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return

    try {
      await pedidosApi.eliminar(x._id)
      setPedidos(prev => prev.filter(item => item._id !== x._id))
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', timer: 2000, showConfirmButton: false, title: 'Pedido eliminado' })
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return pedidos.filter(p => {
      const estOk = filtroEstado === 'Todos' || p.estado === filtroEstado
      const fecOk = !filtroFecha || diaLocal(p.hora_llegada || p.createdAt) === filtroFecha
      const txtOk = !q || `${p.nombre_pedido || ''} ${p.nombre_destinatario || ''} ${p.apartamento_destino || ''} ${p.descripcion || ''}`.toLowerCase().includes(q)
      return estOk && fecOk && txtOk
    })
  }, [pedidos, filtroEstado, filtroFecha, busqueda])

  const pendientes = pedidos.filter(p => p.estado === 'Pendiente').length
  const entregados = pedidos.filter(p => p.estado === 'Entregado').length

  return (
    <section className="panel-section">
      <div className="panel-card">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
          <div>
            <span className="eyebrow">PEDIDOS Y DELIVERIES</span>
            <h3 className="h5 mb-0">Pedidos registrados en portería</h3>
          </div>
          <div className="d-flex gap-2">
            <span className="badge bg-secondary">Total: {pedidos.length}</span>
            <span className="badge bg-primary">En portería: {pendientes}</span>
            <span className="badge bg-success">Entregados: {entregados}</span>
          </div>
        </div>

        {error && <div className="alert alert-warning border-0">{error}</div>}

        <div className="filters-bar mb-3">
          <div>
            <label>Estado</label>
            <select className="form-select form-select-sm" value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}>
              <option value="Todos">Todos</option>
              <option value="Pendiente">En portería</option>
              <option value="Entregado">Entregado</option>
              <option value="Devuelto">Devuelto</option>
              <option value="Cancelado">Cancelado</option>
            </select>
          </div>
          <div>
            <label>Fecha</label>
            <input type="date" className="form-control form-control-sm" value={filtroFecha} onChange={e => setFiltroFecha(e.target.value)} />
          </div>
          <div>
            <label>Buscar</label>
            <input className="form-control form-control-sm" placeholder="Empresa, residente o apto..." value={busqueda} onChange={e => setBusqueda(e.target.value)} />
          </div>
          <button className="btn btn-outline-secondary btn-sm align-self-end" onClick={() => { setFiltroEstado('Todos'); setFiltroFecha(''); setBusqueda('') }}>
            Limpiar filtros
          </button>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr><th>Fecha / Hora</th><th>Pedido / Empresa</th><th>Destinatario</th><th>Apto</th><th>Detalles</th><th>Estado</th><th className="text-end">Acciones</th></tr>
            </thead>
            <tbody>
              {visibles.map(p => (
                <tr key={p._id}>
                  <td>{p.hora_llegada ? new Date(p.hora_llegada).toLocaleString() : '—'}</td>
                  <td className="fw-semibold">{p.nombre_pedido}</td>
                  <td>{p.nombre_destinatario}</td>
                  <td><span className="badge bg-light text-dark border">{p.apartamento_destino}</span></td>
                  <td>{p.descripcion || '—'}</td>
                  <td>
                    <select className="form-select form-select-sm" value={p.estado || 'Pendiente'} onChange={e => cambiarEstado(p, e.target.value)}>
                      {Object.entries(ETIQUETA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                  <td className="text-end">
                    <button className="btn btn-sm btn-outline-danger" onClick={() => eliminar(p)} title="Eliminar (solo administrador)">🗑️</button>
                  </td>
                </tr>
              ))}
              {!visibles.length && (
                <tr><td colSpan="7" className="text-center py-4 text-muted">
                  {cargando ? 'Cargando...' : 'No hay pedidos para mostrar.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
