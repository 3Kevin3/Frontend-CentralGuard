import { useEffect, useMemo, useState, useCallback } from 'react'
import DataTable from 'react-data-table-component'
import { mensajesApi, novedadesApi, rondasApi, turnosApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'
import './VigilantePanel.css'

const normalizar = (valor) => String(valor || '').trim().toLowerCase()

const formatFechaMensaje = (fecha) => {
  if (!fecha) return ''
  try {
    return new Date(fecha).toLocaleString('es-CO', {
      dateStyle: 'short',
      timeStyle: 'short'
    })
  } catch {
    return fecha
  }
}

const customTableStyles = {
  headRow: { style: { backgroundColor: 'rgba(255,255,255,0.03)', borderTopStyle: 'solid', borderTopWidth: '1px', borderTopColor: 'rgba(255,255,255,0.08)' } },
  headCells: { style: { color: '#94a3b8', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' } },
  cells: { style: { fontSize: '0.875rem', color: '#e2e8f0' } },
  rows: {
    style: {
      minHeight: '60px', backgroundColor: 'transparent', color: '#e2e8f0',
      '&:not(:last-child)': { borderBottomStyle: 'solid', borderBottomWidth: '1px', borderBottomColor: 'rgba(255,255,255,0.06)' },
    },
    highlightOnHoverStyle: { backgroundColor: 'rgba(56, 189, 248, 0.10)', color: '#ffffff', transitionDuration: '0.15s', transitionProperty: 'background-color, color', outlineStyle: 'none' },
  },
  table: { style: { backgroundColor: 'transparent' } },
  pagination: { style: { color: '#94a3b8', backgroundColor: 'transparent' } },
}

const paginationOptions = {
  rowsPerPageText: 'Filas por página:',
  rangeSeparatorText: 'de',
  selectAllRowsItem: true,
  selectAllRowsItemText: 'Todos'
}

export default function VigilantePanel({ usuario }) {
  const [novedades, setNovedades] = useState([])
  const [rondas, setRondas] = useState([])
  const [turnos, setTurnos] = useState([])
  const [mensajes, setMensajes] = useState([])

  const [filtroTexto, setFiltroTexto] = useState('')
  const [filtroPrioridad, setFiltroPrioridad] = useState('Todas')
  const [filtroEstado, setFiltroEstado] = useState('Todos')
  const [filtroFecha, setFiltroFecha] = useState('')

  const [tipoNovedad, setTipoNovedad] = useState('Seguridad')
  const [prioridad, setPrioridad] = useState('Baja')
  const [descripcion, setDescripcion] = useState('')
  const [registrandoNovedad, setRegistrandoNovedad] = useState(false)

  const [nuevoMensaje, setNuevoMensaje] = useState('')
  const [cargando, setCargando] = useState(true)
  const [enviandoMensaje, setEnviandoMensaje] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const [n, r, m, t] = await Promise.all([
        novedadesApi.listar(),
        rondasApi.listar(),
        mensajesApi.listar(),
        turnosApi.listar({ empleado: usuario?._id || usuario?.idusuario })
      ])
      setNovedades(Array.isArray(n) ? n : [])
      setRondas(Array.isArray(r) ? r : [])
      setMensajes(Array.isArray(m) ? m : [])
      setTurnos(Array.isArray(t) ? t : [])
    } catch {
      Swal.fire('Error de conexión', 'No se pudieron obtener los datos.', 'error')
    } finally {
      setCargando(false)
    }
  }, [usuario])

  useEffect(() => {
    cargar()
  }, [cargar])

  const misNovedadesContador = novedades.length
  const rondasCompletadas = rondas.length
  const pendientes = useMemo(() => novedades.filter(n => normalizar(n.estado) === 'pendiente').length, [novedades])
  const resueltas = useMemo(() => novedades.filter(n => normalizar(n.estado) === 'resuelto').length, [novedades])

  const visibles = useMemo(() => {
    return novedades.filter(n => {
      const prioridadOk = filtroPrioridad === 'Todas' || normalizar(n.prioridad) === normalizar(filtroPrioridad)
      const estadoOk = filtroEstado === 'Todos' || normalizar(n.estado) === normalizar(filtroEstado)
      const fechaOk = !filtroFecha || String(n.hora_reporte || n.createdAt || '').slice(0, 10) === filtroFecha

      const textoOk = !filtroTexto ||
        normalizar(n.descripcion_hechos).includes(normalizar(filtroTexto)) ||
        normalizar(n.tipo_novedad).includes(normalizar(filtroTexto))

      return prioridadOk && estadoOk && fechaOk && textoOk
    })
  }, [novedades, filtroPrioridad, filtroEstado, filtroFecha, filtroTexto])

  const registrarNovedad = async (e) => {
    e.preventDefault()
    if (!descripcion.trim()) {
      return Swal.fire('Campos incompletos', 'Por favor llena la descripción.', 'warning')
    }
    const turnoActivo = turnos.find(t => ['aceptado', 'activo'].includes(t.estado)) || turnos[0]
    if (!turnoActivo) {
      return Swal.fire('Sin turno', 'Necesitas tener un turno asignado para reportar una novedad.', 'warning')
    }

    setRegistrandoNovedad(true)
    try {
      const data = await novedadesApi.crear({
        turno: turnoActivo._id,
        tipo_novedad: tipoNovedad,
        prioridad,
        descripcion_hechos: descripcion.trim(),
        estado: 'Pendiente'
      })
      setNovedades(prev => [data, ...prev])
      setTipoNovedad('Seguridad')
      setPrioridad('Baja')
      setDescripcion('')
      Swal.fire('Registrada', 'La novedad fue enviada al supervisor.', 'success')
    } catch (err) {
      Swal.fire('Error', 'No se pudo guardar la novedad: ' + err.message, 'error')
    } finally {
      setRegistrandoNovedad(false)
    }
  }

  const columnasNovedades = useMemo(() => [
    {
      name: 'Fecha / Hora',
      selector: row => row.hora_reporte || row.createdAt || '',
      sortable: true,
      grow: 1,
      cell: row => (
        <div>
          <div className="fw-semibold">{String(row.hora_reporte || row.createdAt || '—').slice(0, 10)}</div>
          <small className="text-muted">{formatFechaMensaje(row.hora_reporte || row.createdAt)}</small>
        </div>
      )
    },
    { name: 'Tipo Novedad', selector: row => row.tipo_novedad || '—', sortable: true, grow: 1 },
    {
      name: 'Prioridad',
      selector: row => row.prioridad || '',
      sortable: true,
      grow: 0.8,
      cell: row => (
        <span className={`badge rounded-pill priority-${normalizar(row.prioridad)}`}>
          {row.prioridad || 'Baja'}
        </span>
      )
    },
    { name: 'Descripción', selector: row => row.descripcion_hechos || '—', grow: 2, wrap: true },
    {
      name: 'Estado',
      selector: row => row.estado || 'Pendiente',
      sortable: true,
      grow: 1,
      cell: row => <EstadoNovedad estado={row.estado} />
    }
  ], [])

  const enviarMensaje = async () => {
    const contenido = nuevoMensaje.trim()
    if (!contenido) return

    setEnviandoMensaje(true)
    try {
      const data = await mensajesApi.crear({ remitente: 'Vigilante', destinatario: 'Supervisor', mensaje: contenido })
      setMensajes(prev => [...prev, data])
      setNuevoMensaje('')
    } catch (err) {
      Swal.fire('No se pudo enviar', err.message || 'Error', 'error')
    } finally {
      setEnviandoMensaje(false)
    }
  }

  return (
    <div className="role-panel">
      <div className="dashboard-heading">
        <div>
          <span className="eyebrow">CONTROL DE TURNO</span>
          <h1>Panel de Vigilante</h1>
          <p className="text-muted mb-0">Reporte de novedades, registro de eventos y comunicación.</p>
        </div>

        <button className="btn btn-dark rounded-pill px-4" onClick={cargar} disabled={cargando}>
          {cargando ? 'Actualizando...' : '↻ Actualizar'}
        </button>
      </div>

      <section className="panel-section">
        <div className="stats-grid">
          <StatCard color="primary" icon="📝" title="Novedades Registradas" value={misNovedadesContador} />
          <StatCard color="success" icon="🛡️" title="Rondas Efectuadas" value={rondasCompletadas} />
          <StatCard color="warning" icon="◷" title="Pendientes" value={pendientes} />
          <StatCard color="success" icon="✓" title="Resueltas" value={resueltas} />
        </div>
      </section>

      <section className="panel-section mt-4">
        <div className="panel-card">
          <span className="eyebrow">NUEVO REPORTE</span>
          <h3 className="h5 mb-3">Registrar Novedad</h3>

          <form onSubmit={registrarNovedad}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold">Tipo de Novedad</label>
                <select className="form-select" value={tipoNovedad} onChange={e => setTipoNovedad(e.target.value)}>
                  <option value="Seguridad">Seguridad</option>
                  <option value="Mantenimiento">Mantenimiento</option>
                  <option value="Convivencia">Convivencia</option>
                  <option value="Emergencia">Emergencia</option>
                  <option value="Otra">Otra</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Prioridad</label>
                <select className="form-select" value={prioridad} onChange={e => setPrioridad(e.target.value)}>
                  <option value="Baja">Baja</option>
                  <option value="Media">Media</option>
                  <option value="Alta">Alta</option>
                </select>
              </div>

              <div className="col-12">
                <label className="form-label fw-semibold">Descripción del Suceso</label>
                <textarea
                  className="form-control"
                  rows="3"
                  placeholder="Detalla los hechos sucedidos..."
                  value={descripcion}
                  onChange={e => setDescripcion(e.target.value)}
                  required
                ></textarea>
              </div>

              <div className="col-12 text-end">
                <button type="submit" className="btn btn-primary px-4" disabled={registrandoNovedad}>
                  {registrandoNovedad ? 'Guardando...' : 'Guardar Novedad'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      <section className="panel-section mt-4">
        <div className="panel-card">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <span className="eyebrow">HISTORIAL</span>
              <h3 className="h5 mb-0">Mis Novedades Reportadas</h3>
            </div>
          </div>

          <div className="filters-bar mb-3">
            <div>
              <label>Buscar</label>
              <input type="text" className="form-control form-control-sm" placeholder="Texto..." value={filtroTexto} onChange={e => setFiltroTexto(e.target.value)} />
            </div>
            <div>
              <label>Fecha</label>
              <input type="date" className="form-control form-control-sm" value={filtroFecha} onChange={e => setFiltroFecha(e.target.value)} />
            </div>
            <div>
              <label>Prioridad</label>
              <select className="form-select form-select-sm" value={filtroPrioridad} onChange={e => setFiltroPrioridad(e.target.value)}>
                <option>Todas</option>
                <option>Baja</option>
                <option>Media</option>
                <option>Alta</option>
              </select>
            </div>
            <div>
              <label>Estado</label>
              <select className="form-select form-select-sm" value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}>
                <option>Todos</option>
                <option>Pendiente</option>
                <option>En Gestión</option>
                <option>Resuelto</option>
                <option>Cancelado</option>
              </select>
            </div>
            <button className="btn btn-outline-secondary btn-sm align-self-end" onClick={() => {
              setFiltroTexto(''); setFiltroFecha(''); setFiltroPrioridad('Todas'); setFiltroEstado('Todos')
            }}>Limpiar</button>
          </div>

          <DataTable
            columns={columnasNovedades}
            data={visibles}
            customStyles={customTableStyles}
            progressPending={cargando}
            pagination
            paginationComponentOptions={paginationOptions}
            highlightOnHover
            responsive
            noDataComponent={<div className="p-4 text-center text-muted">No has registrado novedades.</div>}
          />
        </div>
      </section>

      <section className="panel-section mt-4">
        <div className="chat-card">
          <div className="chat-header">
            <div className="d-flex align-items-center gap-2">
              <div className="chat-avatar">S</div>
              <div>
                <strong className="d-block">Supervisor</strong>
                <small className="text-light opacity-75">Chat Operativo</small>
              </div>
            </div>
          </div>

          <div className="chat-messages">
            {mensajes.map((m, i) => (
              <div key={m._id || i} className={`message-row ${normalizar(m.remitente) === 'vigilante' ? 'message-own' : 'message-other'}`}>
                <div className="message-bubble">
                  <p className="mb-1">{m.mensaje || m.contenido}</p>
                  <small className="opacity-75">{formatFechaMensaje(m.createdAt)}</small>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 chat-input-bar d-flex gap-2">
            <input
              type="text"
              className="form-control"
              placeholder="Escribe un mensaje al Supervisor..."
              value={nuevoMensaje}
              onChange={e => setNuevoMensaje(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && enviarMensaje()}
            />
            <button className="btn btn-primary px-4" onClick={enviarMensaje} disabled={enviandoMensaje}>
              Enviar
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

function StatCard({ icon, title, value, color }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon stat-${color}`}>{icon}</div>
      <div>
        <small className="text-muted d-block">{title}</small>
        <span className="h4 fw-bold mb-0">{value}</span>
      </div>
    </div>
  )
}

function EstadoNovedad({ estado }) {
  const valor = estado || 'Pendiente'
  let clase = 'status-pending'
  if (normalizar(valor) === 'en gestión') clase = 'status-process'
  if (normalizar(valor) === 'resuelto') clase = 'status-resolved'
  return <span className={`badge rounded-pill ${clase}`}>{valor}</span>
}
