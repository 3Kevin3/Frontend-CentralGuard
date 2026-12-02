import React, { useEffect, useMemo, useState, useCallback } from 'react'
import DataTable from 'react-data-table-component'
import {
  conjuntosApi,
  mensajesApi,
  novedadesApi,
  puestosApi,
  rondasApi,
  turnosApi,
  usersApi
} from '../../services/centralguardApi'
import Swal from 'sweetalert2'
import './SupervisorPanel.css'
import ModalProgramarTurno from './ModalProgramarTurno'
import SupervisorAdvertencias from './SupervisorAdvertencias'
import SupervisorActivos from './SupervisorActivos'
import SupervisorObjetosPerdidos from './SupervisorObjetosPerdidos'
import SupervisorPedidos from './SupervisorPedidos'
import SupervisorVehiculos from './SupervisorVehiculos'

const ESTADO_TURNO = {
  programado: { texto: 'Programado', clase: 'bg-primary' },
  activo: { texto: 'En curso', clase: 'bg-info text-dark' },
  aceptado: { texto: 'En curso', clase: 'bg-info text-dark' },
  terminado: { texto: 'Terminado', clase: 'bg-success' },
  finalizado: { texto: 'Terminado', clase: 'bg-success' },
  cerrado: { texto: 'Cerrado', clase: 'bg-secondary' },
  cancelado: { texto: 'Cancelado', clase: 'bg-danger' }
}

const TIPOS_NOVEDAD = ['Seguridad', 'Mantenimiento', 'Convivencia', 'Emergencia', 'Otra']
const ESTADOS_NOVEDAD = ['Pendiente', 'En Gestión', 'Resuelto', 'Cancelado']

const normalizar = (valor) => String(valor || '').trim().toLowerCase()

const obtenerHoraFormateada = (fechaStr) => {
  if (!fechaStr) return ''
  try {
    return new Date(fechaStr).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true })
  } catch {
    return ''
  }
}

const horaCorta = (iso) => {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })
  } catch {
    return String(iso).slice(0, 5)
  }
}

const esChatSupAdmin = (m) => {
  const r = normalizar(m.remitente)
  const d = normalizar(m.destinatario)
  return (r === 'supervisor' && d === 'administrador') || (r === 'administrador' && d === 'supervisor')
}

const nombreEmpleado = (emp) => {
  if (!emp || typeof emp !== 'object') return ''
  return `${emp.nombre || ''} ${emp.apellido || ''}`.trim() || emp.correo || ''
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
  noData: { style: { backgroundColor: 'transparent', color: '#94a3b8', padding: '24px' } },
  progress: { style: { backgroundColor: 'transparent', color: '#94a3b8' } },
  pagination: { style: { color: '#94a3b8', backgroundColor: 'transparent' } },
}

const paginationOptions = {
  rowsPerPageText: 'Filas por página:',
  rangeSeparatorText: 'de',
  selectAllRowsItem: true,
  selectAllRowsItemText: 'Todos'
}

export default function SupervisorPanel({ seccionActiva, usuario }) {
  const [novedades, setNovedades] = useState([])
  const [rondas, setRondas] = useState([])
  const [mensajes, setMensajes] = useState([])

  const [filtroVigilante, setFiltroVigilante] = useState('Todos')
  const [filtroFecha, setFiltroFecha] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('Todos')

  const [tituloNovedad, setTituloNovedad] = useState('')
  const [tipoNovedad, setTipoNovedad] = useState('Seguridad')
  const [prioridad, setPrioridad] = useState('Baja')
  const [descripcionNovedad, setDescripcionNovedad] = useState('')
  const [turnoNovedad, setTurnoNovedad] = useState('')
  const [registrandoNovedad, setRegistrandoNovedad] = useState(false)

  const [nuevoMensaje, setNuevoMensaje] = useState('')
  const [cargando, setCargando] = useState(true)
  const [enviandoMensaje, setEnviandoMensaje] = useState(false)

  const [turnos, setTurnos] = useState([])
  const [conjuntos, setConjuntos] = useState([])
  const [puestosDisponibles, setPuestosDisponibles] = useState([])
  const [vigilantes, setVigilantes] = useState([])
  const [mostrarTurno, setMostrarTurno] = useState(false)

  const cargarNovedades = useCallback(async () => {
    try {
      const data = await novedadesApi.listar()
      setNovedades(Array.isArray(data) ? data : [])
    } catch {
      // silencioso
    }
  }, [])

  const cargarMensajes = useCallback(async () => {
    try {
      const data = await mensajesApi.listar()
      setMensajes((Array.isArray(data) ? data : []).filter(esChatSupAdmin))
    } catch {
      // silencioso
    }
  }, [])

  const cargarTurnos = useCallback(async () => {
    try {
      const data = await turnosApi.listar()
      const lista = Array.isArray(data) ? data : []
      setTurnos(lista)
      setTurnoNovedad(prev => (prev && lista.some(t => t._id === prev)) ? prev : (lista[0]?._id || ''))
    } catch {
      // silencioso
    }
  }, [])

  const cargarVigilantes = useCallback(async () => {
    try {
      const data = await usersApi.listar({ rol: 'vigilante' })
      const aprobados = (Array.isArray(data) ? data : []).filter(
        u => u.activo !== false && u.estado_registro !== 'pendiente' && u.estado_registro !== 'rechazado'
      )
      setVigilantes(aprobados)
    } catch {
      // silencioso
    }
  }, [])

  const cargarPuestosYConjuntos = useCallback(async () => {
    try {
      const [pData, cData] = await Promise.all([
        puestosApi.listar({ activo: 'true' }),
        conjuntosApi.listar({ activo: 'true' })
      ])
      setPuestosDisponibles(Array.isArray(pData) ? pData : [])
      setConjuntos(Array.isArray(cData) ? cData : [])
    } catch {
      // silencioso
    }
  }, [])

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const [r] = await Promise.all([
        rondasApi.listar(),
        cargarNovedades(),
        cargarMensajes(),
        cargarTurnos(),
        cargarVigilantes(),
        cargarPuestosYConjuntos()
      ])
      setRondas(Array.isArray(r) ? r : [])
    } catch {
      Swal.fire('Error de conexión', 'No se pudieron obtener los datos.', 'error')
    } finally {
      setCargando(false)
    }
  }, [cargarNovedades, cargarMensajes, cargarTurnos, cargarVigilantes, cargarPuestosYConjuntos])

  useEffect(() => { cargar() }, [cargar])

  useEffect(() => {
    const tNov = setInterval(cargarNovedades, 15000)
    const tMsg = setInterval(cargarMensajes, 5000)
    return () => { clearInterval(tNov); clearInterval(tMsg) }
  }, [cargarNovedades, cargarMensajes])

  const rondasRealizadas = useMemo(() => rondas.filter(r => Boolean(r.hora_marcacion_fin)).length, [rondas])
  const rondasPendientes = useMemo(() => rondas.filter(r => !r.hora_marcacion_fin).length, [rondas])
  const turnosEnCurso = useMemo(() => turnos.filter(t => ['aceptado', 'activo'].includes(normalizar(t.estado))).length, [turnos])
  const turnosProgramados = useMemo(() => turnos.filter(t => normalizar(t.estado) === 'programado').length, [turnos])
  const totalNovedades = novedades.length

  const listaVigilantesNovedades = useMemo(() => {
    const nombres = novedades.map(n => nombreEmpleado(n.turno?.empleado)).filter(Boolean)
    return Array.from(new Set(nombres))
  }, [novedades])

  const novedadesFiltradas = useMemo(() => {
    return novedades.filter(n => {
      const vNombre = nombreEmpleado(n.turno?.empleado)
      const vigilanteOk = filtroVigilante === 'Todos' || normalizar(vNombre) === normalizar(filtroVigilante)
      const fechaOk = !filtroFecha || String(n.hora_reporte || n.createdAt || '').slice(0, 10) === filtroFecha
      const estadoOk = filtroEstado === 'Todos' || normalizar(n.estado || 'Pendiente') === normalizar(filtroEstado)
      return vigilanteOk && fechaOk && estadoOk
    })
  }, [novedades, filtroVigilante, filtroFecha, filtroEstado])

  const agregarNovedadSupervisor = async (e) => {
    e.preventDefault()
    if (!turnoNovedad) {
      return Swal.fire('Falta el turno', 'Selecciona un turno para asociar la novedad.', 'warning')
    }
    if (!descripcionNovedad.trim()) {
      return Swal.fire('Campos incompletos', 'Por favor llena la descripción.', 'warning')
    }

    setRegistrandoNovedad(true)
    try {
      const data = await novedadesApi.crear({
        turno: turnoNovedad,
        titulo: tituloNovedad.trim() || tipoNovedad,
        tipo_novedad: tipoNovedad,
        prioridad,
        descripcion_hechos: descripcionNovedad.trim(),
        estado: 'Pendiente',
        hora_reporte: new Date().toISOString()
      })
      setNovedades(prev => [data, ...prev.filter(n => n._id !== data._id)])
      setTituloNovedad(''); setTipoNovedad('Seguridad'); setPrioridad('Baja'); setDescripcionNovedad('')
      Swal.fire('Registrada', 'Novedad agregada exitosamente.', 'success')
    } catch (error) {
      Swal.fire('Error', 'No se pudo registrar la novedad: ' + error.message, 'error')
    } finally {
      setRegistrandoNovedad(false)
    }
  }

  const cambiarEstadoNovedad = useCallback(async (novedad, nuevoEstado) => {
    try {
      const actualizada = await novedadesApi.actualizar(novedad._id, { estado: nuevoEstado })
      setNovedades(prev => prev.map(n => n._id === novedad._id ? actualizada : n))
    } catch (error) {
      Swal.fire('Error', 'No se pudo actualizar el estado: ' + error.message, 'error')
    }
  }, [])

  const eliminarNovedad = useCallback(async (novedad) => {
    const confirm = await Swal.fire({
      title: '¿Eliminar novedad?', text: 'Esta acción borrará la novedad permanentemente.', icon: 'warning',
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar'
    })
    if (!confirm.isConfirmed) return

    try {
      await novedadesApi.eliminar(novedad._id)
      setNovedades(prev => prev.filter(n => n._id !== novedad._id))
    } catch (error) {
      Swal.fire('Error', 'No se pudo eliminar la novedad: ' + error.message, 'error')
    }
  }, [])

  const columnasNovedades = useMemo(() => [
    {
      name: 'Fecha / Hora',
      selector: row => row.hora_reporte || row.createdAt || '',
      sortable: true,
      grow: 1,
      cell: row => (
        <div>
          <div className="fw-semibold">{String(row.hora_reporte || row.createdAt || '—').slice(0, 10)}</div>
          <small className="text-muted">{obtenerHoraFormateada(row.hora_reporte || row.createdAt)}</small>
        </div>
      )
    },
    { name: 'Vigilante / Turno', selector: row => nombreEmpleado(row.turno?.empleado) || 'Supervisor', sortable: true, grow: 1.2 },
    { name: 'Categoría / Título', selector: row => row.titulo ? `${row.tipo_novedad} · ${row.titulo}` : (row.tipo_novedad || '—'), sortable: true, grow: 1.1 },
    { name: 'Prioridad', selector: row => row.prioridad || 'Baja', sortable: true, grow: 0.7 },
    { name: 'Descripción', selector: row => row.descripcion_hechos || '—', grow: 2, wrap: true },
    {
      name: 'Estado',
      selector: row => row.estado || 'Pendiente',
      sortable: true,
      grow: 1.2,
      cell: row => (
        <select
          className="form-select form-select-sm"
          value={row.estado || 'Pendiente'}
          onChange={(e) => cambiarEstadoNovedad(row, e.target.value)}
        >
          {ESTADOS_NOVEDAD.map(es => <option key={es} value={es}>{es}</option>)}
        </select>
      )
    },
    {
      name: 'Acciones',
      grow: 0.7,
      cell: row => (
        <button className="btn btn-outline-danger btn-sm" onClick={() => eliminarNovedad(row)} title="Eliminar novedad (solo admin)">🗑️</button>
      )
    }
  ], [cambiarEstadoNovedad, eliminarNovedad])

  const eliminarTurno = useCallback(async (turno) => {
    if (turno.estado && !['programado', 'activo'].includes(turno.estado)) {
      return Swal.fire('No se puede eliminar', 'Este turno ya fue aceptado/terminado por el vigilante o está cerrado; queda como registro.', 'info')
    }
    const vigNom = nombreEmpleado(turno.empleado) || 'este vigilante'
    const r = await Swal.fire({
      title: '¿Eliminar turno?', text: `Se quitará el turno de ${vigNom}.`, icon: 'warning',
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return
    try {
      await turnosApi.eliminar(turno._id)
      setTurnos(prev => prev.filter(t => t._id !== turno._id))
    } catch (error) {
      Swal.fire('Error', error.message, 'error')
    }
  }, [])

  const columnasTurnos = useMemo(() => [
    { name: 'Fecha', selector: row => String(row.fecha || '').slice(0, 10), sortable: true, grow: 0.9 },
    { name: 'Horario', selector: row => `${horaCorta(row.hora_inicio)} - ${horaCorta(row.hora_fin)}`, grow: 0.9 },
    { name: 'Vigilante', selector: row => nombreEmpleado(row.empleado) || '—', sortable: true, grow: 1.2 },
    { name: 'Puesto', selector: row => row.puesto_vigilancia?.nombre_identificador || '—', sortable: true, grow: 1.1 },
    { name: 'Conjunto', selector: row => row.conjunto?.nombre_conjunto || '—', sortable: true, grow: 1.1 },
    { name: 'Instrucciones', selector: row => row.observaciones || '—', grow: 1.3, wrap: true },
    {
      name: 'Estado', grow: 0.8,
      cell: row => { const e = ESTADO_TURNO[row.estado || 'programado'] || ESTADO_TURNO.programado; return <span className={`badge ${e.clase}`}>{e.texto}</span> }
    },
    {
      name: 'Acciones', grow: 0.6,
      cell: row => <button className="btn btn-outline-danger btn-sm" onClick={() => eliminarTurno(row)} title="Eliminar turno">🗑️</button>
    }
  ], [eliminarTurno])

  const enviarMensaje = async () => {
    const contenido = nuevoMensaje.trim()
    if (!contenido) return

    setEnviandoMensaje(true)
    try {
      const data = await mensajesApi.crear({
        remitente: 'Supervisor',
        destinatario: 'Administrador',
        mensaje: contenido
      })
      setMensajes(prev => [...prev, data])
      setNuevoMensaje('')
    } catch (error) {
      Swal.fire('No se pudo enviar', error.message || 'Error', 'error')
    } finally {
      setEnviandoMensaje(false)
    }
  }

  const editarMensaje = async (id, textoActual) => {
    const { value: nuevoTexto } = await Swal.fire({
      title: 'Editar mensaje', input: 'textarea', inputValue: textoActual,
      showCancelButton: true, confirmButtonText: 'Guardar', cancelButtonText: 'Cancelar'
    })
    if (nuevoTexto && nuevoTexto.trim() !== textoActual) {
      try {
        await mensajesApi.actualizar(id, { mensaje: nuevoTexto.trim() })
        setMensajes(prev => prev.map(m => m._id === id ? { ...m, mensaje: nuevoTexto.trim() } : m))
      } catch {
        Swal.fire('Error', 'No se pudo editar el mensaje.', 'error')
      }
    }
  }

  const eliminarMensaje = async (id) => {
    const result = await Swal.fire({
      title: '¿Eliminar mensaje?', text: 'Esta acción no se puede deshacer.', icon: 'warning',
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar'
    })
    if (!result.isConfirmed) return
    try {
      await mensajesApi.eliminar(id)
      setMensajes(prev => prev.filter(m => m._id !== id))
    } catch {
      Swal.fire('Error', 'No se pudo eliminar el mensaje.', 'error')
    }
  }

  return (
    <div className="supervisor-content">
      <style>{`
        .supervisor-content { flex: 1; min-width: 0; padding: 0 32px 40px; }
        .supervisor-page-title { padding: 26px 0 24px; display: flex; align-items: center; justify-content: space-between; gap: 20px; }
        .supervisor-page-title h1 { margin: 4px 0 5px; }
        @media (max-width: 900px) { .supervisor-content { padding: 0 16px 30px; } }
        @media (max-width: 520px) { .supervisor-page-title { align-items: flex-start; flex-direction: column; } }
      `}</style>

      <div className="supervisor-page-title">
        <div>
          <span className="eyebrow"> </span>
          <h1>
            {seccionActiva === 'resumen' && 'Resumen operativo'}
            {seccionActiva === 'novedades' && 'Gestión de novedades'}
            {seccionActiva === 'registro' && 'Registrar nueva novedad'}
            {seccionActiva === 'turnos' && 'Programar turnos'}
            {seccionActiva === 'chat' && 'Chat interno'}
            {seccionActiva === 'advertencias' && 'Advertencias disciplinarias'}
            {seccionActiva === 'activos' && 'Gestión de activos'}
            {seccionActiva === 'objetos' && 'Objetos perdidos'}
            {seccionActiva === 'pedidos' && 'Pedidos y deliveries'}
            {seccionActiva === 'vehiculos' && 'Vehículos de visitantes'}
          </h1>
          <p className="text-muted mb-0">
            {seccionActiva === 'resumen' && 'Vista general del estado operativo.'}
            {seccionActiva === 'novedades' && 'Novedades reportadas por los vigilantes, actualizadas periódicamente.'}
            {seccionActiva === 'registro' && 'Registra directamente un nuevo evento operativo.'}
            {seccionActiva === 'turnos' && 'Asigna turnos a cada vigilante. Solo le llegan a la persona elegida.'}
            {seccionActiva === 'chat' && 'Comunicación directa entre Supervisor y Administrador.'}
            {seccionActiva === 'advertencias' && 'Registra llamados de atención y faltas de los vigilantes.'}
            {seccionActiva === 'activos' && 'Inventario de herramientas de trabajo y su asignación a cada vigilante.'}
            {seccionActiva === 'objetos' && 'Objetos que los vigilantes han registrado en custodia.'}
            {seccionActiva === 'pedidos' && 'Pedidos y entregas recibidos en portería.'}
            {seccionActiva === 'vehiculos' && 'Registra el ingreso y la salida de vehículos de visitantes y consulta los parqueaderos disponibles.'}
          </p>
        </div>

        <button className="btn btn-dark rounded-pill px-4" onClick={cargar} disabled={cargando}>
          {cargando ? 'Actualizando...' : '↻ Actualizar'}
        </button>
      </div>

      {seccionActiva === 'resumen' && (
        <section className="panel-section">
          <div className="panel-card">
            <span className="eyebrow">RESUMEN</span>
            <h3 className="h5 mb-3">Estado operativo actual</h3>
            <div className="stats-grid">
              <StatCard color="success" icon="✓" title="Rondas Finalizadas" value={rondasRealizadas} />
              <StatCard color="warning" icon="◷" title="Rondas En Curso" value={rondasPendientes} />
              <StatCard color="primary" icon="🛡" title="Turnos En Curso" value={turnosEnCurso} />
              <StatCard color="warning" icon="📅" title="Turnos Programados" value={turnosProgramados} />
              <StatCard color="primary" icon="🗒" title="Novedades Registradas" value={totalNovedades} />
            </div>
          </div>
        </section>
      )}

      {seccionActiva === 'registro' && (
        <section className="panel-section">
          <div className="panel-card">
            <span className="eyebrow">REGISTRO DIRECTO</span>
            <h3 className="h5 mb-3">Añadir Nueva Novedad</h3>

            <form onSubmit={agregarNovedadSupervisor}>
              <div className="row g-3">
                <div className="col-md-3">
                  <label className="form-label fw-semibold">Turno asociado</label>
                  <select className="form-select" value={turnoNovedad} onChange={e => setTurnoNovedad(e.target.value)} required>
                    <option value="">Selecciona un turno</option>
                    {turnos.map(t => (
                      <option key={t._id} value={t._id}>
                        {String(t.fecha || '').slice(0, 10)} · {nombreEmpleado(t.empleado)} ({t.puesto_vigilancia?.nombre_identificador || 'Puesto'})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label fw-semibold">Categoría</label>
                  <select className="form-select" value={tipoNovedad} onChange={e => setTipoNovedad(e.target.value)}>
                    {TIPOS_NOVEDAD.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label fw-semibold">Título / Asunto</label>
                  <input type="text" className="form-control" placeholder="Ej: Falla de cámara, Portón averiado..." value={tituloNovedad} onChange={e => setTituloNovedad(e.target.value)} />
                </div>
                <div className="col-md-3">
                  <label className="form-label fw-semibold">Prioridad</label>
                  <select className="form-select" value={prioridad} onChange={e => setPrioridad(e.target.value)}>
                    <option value="Baja">Baja</option>
                    <option value="Media">Media</option>
                    <option value="Alta">Alta</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold">Descripción de los Hechos</label>
                  <textarea className="form-control" rows="4" placeholder="Detalles sobre lo ocurrido..." value={descripcionNovedad} onChange={e => setDescripcionNovedad(e.target.value)} required></textarea>
                </div>
                <div className="col-12 text-end">
                  <button type="submit" className="btn btn-primary px-4" disabled={registrandoNovedad}>
                    {registrandoNovedad ? 'Guardando...' : 'Añadir Novedad'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </section>
      )}

      {seccionActiva === 'novedades' && (
        <section className="panel-section">
          <div className="panel-card">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <span className="eyebrow"> GESTIÓN DE NOVEDADES</span>
                <h3 className="h5 mb-0">Consultar y Gestionar Novedades</h3>
              </div>
            </div>

            <div className="filters-bar mb-3">
              <div>
                <label>Filtrar por Vigilante</label>
                <select className="form-select form-select-sm" value={filtroVigilante} onChange={e => setFiltroVigilante(e.target.value)}>
                  <option value="Todos">Todos</option>
                  {listaVigilantesNovedades.map((v, idx) => <option key={idx} value={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label>Filtrar por Fecha</label>
                <input type="date" className="form-control form-control-sm" value={filtroFecha} onChange={e => setFiltroFecha(e.target.value)} />
              </div>
              <div>
                <label>Filtrar por Estado</label>
                <select className="form-select form-select-sm" value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}>
                  <option value="Todos">Todos</option>
                  {ESTADOS_NOVEDAD.map(es => <option key={es} value={es}>{es}</option>)}
                </select>
              </div>
              <button className="btn btn-outline-secondary btn-sm align-self-end" onClick={() => { setFiltroVigilante('Todos'); setFiltroFecha(''); setFiltroEstado('Todos') }}>
                Limpiar filtros
              </button>
            </div>

            <DataTable
              columns={columnasNovedades}
              data={novedadesFiltradas}
              customStyles={customTableStyles}
              progressPending={cargando}
              pagination
              paginationComponentOptions={paginationOptions}
              highlightOnHover
              responsive
              noDataComponent={<div className="p-4 text-center text-muted">No se encontraron novedades.</div>}
            />
          </div>
        </section>
      )}

      {seccionActiva === 'turnos' && (
        <section className="panel-section">
          <div className="panel-card">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <span className="eyebrow">PROGRAMACIÓN</span>
                <h3 className="h5 mb-0">Turnos de los vigilantes</h3>
              </div>
              <button className="btn btn-primary" onClick={async () => { await Promise.all([cargarVigilantes(), cargarPuestosYConjuntos()]); setMostrarTurno(true) }}>
                + Programar turno
              </button>
            </div>

            <DataTable
              columns={columnasTurnos}
              data={turnos}
              customStyles={customTableStyles}
              progressPending={cargando}
              pagination
              paginationComponentOptions={paginationOptions}
              highlightOnHover
              responsive
              noDataComponent={<div className="p-4 text-center text-muted">No hay turnos programados.</div>}
            />
          </div>
        </section>
      )}

      {seccionActiva === 'chat' && (
        <section className="panel-section">
          <div className="chat-card">
            <div className="chat-header">
              <div className="d-flex align-items-center gap-2">
                <div className="chat-avatar">A</div>
                <div>
                  <strong className="d-block"> Chat Interno</strong>
                  <small className="text-light opacity-75">Supervisor ↔ Administrador</small>
                </div>
              </div>
            </div>

            <div className="chat-messages">
              {mensajes.length === 0 && <p className="text-muted text-center mb-0">Aún no hay mensajes.</p>}
              {mensajes.map((m) => {
                const esPropio = normalizar(m.remitente) === 'supervisor'
                const texto = m.mensaje || m.contenido
                return (
                  <div key={m._id} className={`message-row ${esPropio ? 'message-own' : 'message-other'}`}>
                    <div className="message-bubble">
                      <p className="mb-1">{texto}</p>
                      <div className="message-footer">
                        <span className="message-time">{obtenerHoraFormateada(m.createdAt || m.fecha) || 'Reciente'}</span>
                        {esPropio && (
                          <div className="chat-actions">
                            <button className="chat-btn-action" onClick={() => editarMensaje(m._id, texto)}>Editar</button>
                            <button className="chat-btn-action" onClick={() => eliminarMensaje(m._id)}>Eliminar</button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="p-3 chat-input-bar d-flex gap-2">
              <input
                type="text" className="form-control" placeholder="Escribe un mensaje al Administrador..."
                value={nuevoMensaje} onChange={e => setNuevoMensaje(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && enviarMensaje()}
              />
              <button className="btn btn-primary px-4" onClick={enviarMensaje} disabled={enviandoMensaje}>Enviar</button>
            </div>
          </div>
        </section>
      )}
      {seccionActiva === 'advertencias' && <SupervisorAdvertencias vigilantes={vigilantes} usuario={usuario} />}
      {seccionActiva === 'activos' && <SupervisorActivos vigilantes={vigilantes} usuario={usuario} />}
      {seccionActiva === 'objetos' && <SupervisorObjetosPerdidos vigilantes={vigilantes} />}
      {seccionActiva === 'pedidos' && <SupervisorPedidos vigilantes={vigilantes} />}
      {seccionActiva === 'vehiculos' && <SupervisorVehiculos usuario={usuario} vigilantes={vigilantes} />}

      {mostrarTurno && (
        <ModalProgramarTurno
          vigilantes={vigilantes}
          conjuntos={conjuntos}
          puestos={puestosDisponibles}
          asignadoPor={usuario?.nombre || 'Supervisor'}
          onCerrar={() => setMostrarTurno(false)}
          onGuardado={cargarTurnos}
        />
      )}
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
