import { useCallback, useEffect, useState } from 'react'
import { novedadesApi, turnosApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'

const TIPOS_NOVEDAD = ['Seguridad', 'Mantenimiento', 'Convivencia', 'Emergencia', 'Otra']

export default function RegistroNovedades({ usuario }) {
  const idUsuario = usuario?._id || usuario?.idusuario
  const [novedades, setNovedades] = useState([])
  const [turnos, setTurnos] = useState([])
  const [turnoId, setTurnoId] = useState('')
  const [titulo, setTitulo] = useState('')
  const [tipoNovedad, setTipoNovedad] = useState('Seguridad')
  const [descripcion, setDescripcion] = useState('')
  const [prioridad, setPrioridad] = useState('Media')
  const [editId, setEditId] = useState(null)

  const cargarDatos = useCallback(async () => {
    if (!idUsuario) return
    try {
      const [novs, tData] = await Promise.all([
        novedadesApi.listar(),
        turnosApi.listar({ empleado: idUsuario })
      ])
      setNovedades(Array.isArray(novs) ? novs : [])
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

  useEffect(() => { cargarDatos() }, [cargarDatos])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!editId && !turnoId) {
      return Swal.fire('Sin turno', 'Necesitas tener un turno asignado para reportar una novedad.', 'warning')
    }

    try {
      if (editId) {
        await novedadesApi.actualizar(editId, {
          titulo: titulo.trim(),
          tipo_novedad: tipoNovedad,
          descripcion_hechos: descripcion.trim(),
          prioridad
        })
        Swal.fire('Editado', 'Novedad modificada', 'success')
        setEditId(null)
      } else {
        await novedadesApi.crear({
          turno: turnoId,
          titulo: titulo.trim(),
          tipo_novedad: tipoNovedad,
          descripcion_hechos: descripcion.trim(),
          prioridad,
          estado: 'Pendiente',
          hora_reporte: new Date().toISOString()
        })
        Swal.fire('Reportado', 'Novedad enviada al supervisor', 'success')
      }
      setTitulo(''); setDescripcion(''); setPrioridad('Media'); setTipoNovedad('Seguridad')
      cargarDatos()
    } catch (error) {
      Swal.fire('Error', error.message, 'error')
    }
  }

  const prepararEdicion = (item) => {
    setEditId(item._id)
    setTitulo(item.titulo || '')
    setTipoNovedad(item.tipo_novedad || 'Seguridad')
    setDescripcion(item.descripcion_hechos || '')
    setPrioridad(item.prioridad || 'Media')
  }

  return (
    <div className="p-3">
      <h3><i className="bi bi-exclamation-triangle me-2"></i>Novedades</h3>
      <form onSubmit={handleSubmit} className="row g-2 mb-4">
        {!editId && (
          <div className="col-md-3">
            <select className="form-select" value={turnoId} onChange={e => setTurnoId(e.target.value)} required>
              <option value="">Selecciona tu turno...</option>
              {turnos.map(t => (
                <option key={t._id} value={t._id}>
                  {String(t.fecha || '').slice(0, 10)} · {t.puesto_vigilancia?.nombre_identificador || 'Puesto'}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="col-md-2">
          <select className="form-select" value={tipoNovedad} onChange={e => setTipoNovedad(e.target.value)}>
            {TIPOS_NOVEDAD.map(tp => <option key={tp} value={tp}>{tp}</option>)}
          </select>
        </div>
        <div className="col-md-2">
          <input className="form-control" placeholder="Título novedad" value={titulo} onChange={e => setTitulo(e.target.value)} required />
        </div>
        <div className="col-md-2">
          <select className="form-select" value={prioridad} onChange={e => setPrioridad(e.target.value)}>
            <option value="Baja">Prioridad Baja</option>
            <option value="Media">Prioridad Media</option>
            <option value="Alta">Prioridad Alta</option>
          </select>
        </div>
        <div className="col-md-3">
          <input className="form-control" placeholder="Descripción de los hechos" value={descripcion} onChange={e => setDescripcion(e.target.value)} required />
        </div>
        <div className="col-12 text-end">
          <button className={`btn ${editId ? 'btn-warning' : 'btn-danger'} px-4`}>
            {editId ? 'Guardar cambios' : 'Reportar novedad'}
          </button>
          {editId && (
            <button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setEditId(null); setTitulo(''); setDescripcion('') }}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      <table className="table table-striped align-middle">
        <thead>
          <tr>
            <th>Categoría / Título</th>
            <th>Prioridad</th>
            <th>Descripción</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {novedades.map(n => (
            <tr key={n._id}>
              <td>{n.titulo ? `${n.tipo_novedad} · ${n.titulo}` : n.tipo_novedad}</td>
              <td><span className={`badge ${String(n.prioridad).toLowerCase() === 'alta' ? 'bg-danger' : 'bg-warning text-dark'}`}>{n.prioridad || 'Baja'}</span></td>
              <td>{n.descripcion_hechos}</td>
              <td>{n.estado || 'Pendiente'}</td>
              <td>
                <button className="btn btn-sm btn-outline-warning" onClick={() => prepararEdicion(n)}>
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
