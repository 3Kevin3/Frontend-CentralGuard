import { useCallback, useEffect, useState } from 'react'
import { objetosApi, puestosApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'

export default function ObjetosPerdidos() {
  const [objetos, setObjetos] = useState([])
  const [puestos, setPuestos] = useState([])
  const [articulo, setArticulo] = useState('')
  const [ubicacion, setUbicacion] = useState('')
  const [puestoId, setPuestoId] = useState('')
  const [entregadoA, setEntregadoA] = useState('')
  const [estado, setEstado] = useState('en_custodia')
  const [editId, setEditId] = useState(null)

  const cargarObjetos = useCallback(async () => {
    try {
      const [oData, pData] = await Promise.all([
        objetosApi.listar(),
        puestosApi.listar({ activo: 'true' })
      ])
      setObjetos(Array.isArray(oData) ? oData : [])
      setPuestos(Array.isArray(pData) ? pData : [])
    } catch {
      // silencioso
    }
  }, [])

  useEffect(() => {
    cargarObjetos()
    const t = setInterval(cargarObjetos, 15000)
    return () => clearInterval(t)
  }, [cargarObjetos])

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        nombre_objeto: articulo.trim(),
        descripcion_detallada: ubicacion.trim(),
        puesto_vigilancia: puestoId || null,
        estado,
        entregado_a: entregadoA.trim() || null
      }
      if (editId) {
        await objetosApi.actualizar(editId, payload)
        Swal.fire('Actualizado', 'Registro de objeto modificado', 'success')
        setEditId(null)
      } else {
        await objetosApi.crear(payload)
        Swal.fire('Registrado', 'Objeto en custodia reportado', 'success')
      }
      setArticulo(''); setUbicacion(''); setPuestoId(''); setEntregadoA(''); setEstado('en_custodia')
      cargarObjetos()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const prepararEdicion = (item) => {
    setEditId(item._id)
    setArticulo(item.nombre_objeto || '')
    setUbicacion(item.descripcion_detallada || '')
    setPuestoId(item.puesto_vigilancia?._id || item.puesto_vigilancia || '')
    setEntregadoA(item.entregado_a || '')
    setEstado(item.estado || 'en_custodia')
  }

  return (
    <div className="p-3">
      <h3><i className="bi bi-box-seam me-2"></i>Objetos Perdidos</h3>
      <form onSubmit={handleSubmit} className="row g-2 mb-4">
        <div className="col-md-3">
          <input className="form-control" placeholder="Artículo / Objeto" value={articulo} onChange={e => setArticulo(e.target.value)} required />
        </div>
        <div className="col-md-3">
          <input className="form-control" placeholder="Lugar o descripción del hallazgo" value={ubicacion} onChange={e => setUbicacion(e.target.value)} />
        </div>
        <div className="col-md-2">
          <select className="form-select" value={puestoId} onChange={e => setPuestoId(e.target.value)}>
            <option value="">Puesto (opcional)</option>
            {puestos.map(p => <option key={p._id} value={p._id}>{p.nombre_identificador}</option>)}
          </select>
        </div>
        <div className="col-md-2">
          <select className="form-select" value={estado} onChange={e => setEstado(e.target.value)}>
            <option value="en_custodia">En custodia</option>
            <option value="entregado">Entregado</option>
            <option value="descartado">Descartado</option>
          </select>
        </div>
        <div className="col-md-2">
          <input className="form-control" placeholder="Entregado a (opcional)" value={entregadoA} onChange={e => setEntregadoA(e.target.value)} />
        </div>
        <div className="col-12 text-end">
          <button className={`btn ${editId ? 'btn-warning' : 'btn-info text-white'} px-4`}>
            {editId ? 'Guardar cambios' : 'Registrar objeto'}
          </button>
          {editId && (
            <button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setEditId(null); setArticulo(''); setUbicacion(''); setPuestoId(''); setEntregadoA(''); setEstado('en_custodia') }}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      <table className="table table-hover align-middle">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Artículo</th>
            <th>Puesto</th>
            <th>Descripción / Hallazgo</th>
            <th>Estado</th>
            <th>Entregado a</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
          {objetos.map(o => (
            <tr key={o._id}>
              <td>{o.fecha_hallazgo ? new Date(o.fecha_hallazgo).toLocaleDateString() : '—'}</td>
              <td>{o.nombre_objeto}</td>
              <td>{o.puesto_vigilancia?.nombre_identificador || '—'}</td>
              <td>{o.descripcion_detallada || 'N/A'}</td>
              <td><span className={`badge ${o.estado === 'entregado' ? 'bg-success' : o.estado === 'descartado' ? 'bg-secondary' : 'bg-warning text-dark'}`}>{o.estado}</span></td>
              <td>{o.entregado_a || '—'}</td>
              <td>
                <button className="btn btn-sm btn-outline-warning" onClick={() => prepararEdicion(o)}>
                  <i className="bi bi-pencil-square"></i> Editar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
