import { useCallback, useEffect, useState } from 'react'
import { pedidosApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'

export default function ControlPedidos() {
  const [pedidos, setPedidos] = useState([])
  const [nombrePedido, setNombrePedido] = useState('')
  const [destinatario, setDestinatario] = useState('')
  const [apartamento, setApartamento] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [estado, setEstado] = useState('Pendiente')
  const [editId, setEditId] = useState(null)

  const cargarPedidos = useCallback(async () => {
    try {
      const data = await pedidosApi.listar()
      setPedidos(Array.isArray(data) ? data : [])
    } catch {
      // silencioso
    }
  }, [])

  useEffect(() => {
    cargarPedidos()
    const t = setInterval(cargarPedidos, 15000)
    return () => clearInterval(t)
  }, [cargarPedidos])

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        nombre_pedido: nombrePedido.trim(),
        nombre_destinatario: destinatario.trim(),
        apartamento_destino: apartamento.trim(),
        descripcion: descripcion.trim(),
        estado
      }
      if (editId) {
        await pedidosApi.actualizar(editId, payload)
        Swal.fire('¡Actualizado!', 'El pedido fue modificado correctamente.', 'success')
        setEditId(null)
      } else {
        await pedidosApi.crear(payload)
        Swal.fire('¡Registrado!', 'Pedido guardado en portería.', 'success')
      }
      setNombrePedido(''); setDestinatario(''); setApartamento(''); setDescripcion(''); setEstado('Pendiente')
      cargarPedidos()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const prepararEdicion = (item) => {
    setEditId(item._id)
    setNombrePedido(item.nombre_pedido || '')
    setDestinatario(item.nombre_destinatario || '')
    setApartamento(item.apartamento_destino || '')
    setDescripcion(item.descripcion || '')
    setEstado(item.estado || 'Pendiente')
  }

  return (
    <div className="p-3">
      <div className="d-flex align-items-center mb-3">
        <div className="bg-info bg-opacity-10 p-3 rounded-3 me-3 text-info fs-3">
          <i className="bi bi-bag-check-fill"></i>
        </div>
        <div>
          <h3 className="fw-bold mb-0">Control de Pedidos y Deliveries</h3>
          <small className="text-muted">Registro y custodia de entregas a domicilio en portería</small>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="row g-3 mb-4 p-3 bg-light rounded-3 border">
        <div className="col-md-3">
          <label className="form-label fw-semibold small">Pedido / Empresa:</label>
          <input className="form-control" value={nombrePedido} onChange={e => setNombrePedido(e.target.value)} placeholder="Ej: Rappi / Amazon" required />
        </div>
        <div className="col-md-3">
          <label className="form-label fw-semibold small">Destinatario:</label>
          <input className="form-control" value={destinatario} onChange={e => setDestinatario(e.target.value)} placeholder="Ej: Juan Pérez" required />
        </div>
        <div className="col-md-3">
          <label className="form-label fw-semibold small">Apartamento / Destino:</label>
          <input className="form-control" value={apartamento} onChange={e => setApartamento(e.target.value)} placeholder="Ej: Torre 2 - Apto 302" required />
        </div>
        <div className="col-md-3">
          <label className="form-label fw-semibold small">Estado del Pedido:</label>
          <select className="form-select" value={estado} onChange={e => setEstado(e.target.value)}>
            <option value="Pendiente">Recibido en portería</option>
            <option value="Entregado">Entregado a residente</option>
            <option value="Devuelto">Devuelto</option>
            <option value="Cancelado">Cancelado</option>
          </select>
        </div>
        <div className="col-md-10">
          <label className="form-label fw-semibold small">Descripción o Detalles:</label>
          <input className="form-control" value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="Ej: Caja mediana, comida rápida, etc." />
        </div>
        <div className="col-md-2 d-flex align-items-end">
          <button className={`btn w-100 fw-bold ${editId ? 'btn-warning' : 'btn-info text-white'}`}>
            {editId ? 'Actualizar' : 'Guardar'}
          </button>
        </div>
      </form>

      <table className="table table-hover align-middle bg-white rounded-3 overflow-hidden shadow-sm">
        <thead className="table-light">
          <tr>
            <th>FECHA / HORA</th>
            <th>PEDIDO / EMPRESA</th>
            <th>DESTINATARIO</th>
            <th>APTO</th>
            <th>DETALLES</th>
            <th>ESTADO</th>
            <th className="text-center">ACCIÓN</th>
          </tr>
        </thead>
        <tbody>
          {pedidos.length === 0 ? (
            <tr>
              <td colSpan="7" className="text-center py-4 text-muted">No hay pedidos registrados.</td>
            </tr>
          ) : (
            pedidos.map(p => (
              <tr key={p._id}>
                <td>{p.hora_llegada ? new Date(p.hora_llegada).toLocaleString() : '—'}</td>
                <td><strong>{p.nombre_pedido}</strong></td>
                <td>{p.nombre_destinatario}</td>
                <td><span className="badge bg-light text-dark border">{p.apartamento_destino}</span></td>
                <td>{p.descripcion || '—'}</td>
                <td>
                  <span className={`badge ${p.estado === 'Entregado' ? 'bg-success' : p.estado === 'Pendiente' ? 'bg-primary' : 'bg-secondary'}`}>
                    {p.estado}
                  </span>
                </td>
                <td className="text-center">
                  <button className="btn btn-sm btn-outline-warning" onClick={() => prepararEdicion(p)}>
                    <i className="bi bi-pencil-square me-1"></i> Editar
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
