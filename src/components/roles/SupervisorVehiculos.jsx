import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  parqueaderosApi,
  personasApi,
  registrosAccesoApi,
  turnosApi,
  vehiculosApi
} from '../../services/centralguardApi'
import Swal from 'sweetalert2'

const normalizarPlaca = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
const hora = (f) => f ? new Date(f).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
const toast = (title) => Swal.fire({ toast: true, position: 'top-end', icon: 'success', title, timer: 2000, showConfirmButton: false })

export default function SupervisorVehiculos() {
  const [accesos, setAccesos] = useState([])
  const [fijos, setFijos] = useState([])
  const [turnos, setTurnos] = useState([])
  const [turnoId, setTurnoId] = useState('')
  const [cupo, setCupo] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [documento, setDocumento] = useState('')
  const [destino, setDestino] = useState('')
  const [placa, setPlaca] = useState('')

  const [verFiltro, setVerFiltro] = useState('dentro')
  const [busqueda, setBusqueda] = useState('')

  const cargar = useCallback(async () => {
    try {
      const [a, f, c, t] = await Promise.all([
        registrosAccesoApi.listar(),
        vehiculosApi.listar({ es_fijo: 'true', activo: 'true' }),
        parqueaderosApi.getConfig(),
        turnosApi.listar()
      ])
      setError('')
      const listaAccesos = (Array.isArray(a) ? a : []).filter(x => x.vehiculo && normalizarPlaca(x.vehiculo.placa))
      setAccesos(listaAccesos)
      setFijos(Array.isArray(f) ? f : [])
      setCupo(c?.cupo_visitantes ?? null)
      const listaTurnos = Array.isArray(t) ? t : []
      setTurnos(listaTurnos)
      setTurnoId(prev => {
        if (prev && listaTurnos.some(x => x._id === prev)) return prev
        const activo = listaTurnos.find(x => ['aceptado', 'activo', 'programado'].includes(x.estado)) || listaTurnos[0]
        return activo?._id || ''
      })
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

  const fijasMap = useMemo(() => new Map(fijos.map(f => [normalizarPlaca(f.placa), f])), [fijos])
  const dentro = useMemo(() => accesos.filter(a => !a.hora_salida), [accesos])
  const ocupados = dentro.filter(a => !fijasMap.has(normalizarPlaca(a.vehiculo?.placa))).length
  const disponibles = cupo === null ? null : Math.max(cupo - ocupados, 0)
  const lleno = cupo !== null && ocupados >= cupo
  const placaFija = fijasMap.get(normalizarPlaca(placa))

  useEffect(() => {
    if (placaFija) {
      const partes = String(placaFija.propietario || '').trim().split(/\s+/)
      setNombre(n => n || partes[0] || '')
      setApellido(ap => ap || partes.slice(1).join(' ') || 'Propietario')
      setDestino(d => d || placaFija.destino || '')
    }
  }, [placaFija])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const placaNorm = normalizarPlaca(placa)
    if (!placaNorm) return Swal.fire('Falta la placa', 'Escribe la placa del vehículo del visitante.', 'warning')
    if (!turnoId) return Swal.fire('Sin turno activo', 'Debe existir al menos un turno programado o activo para asociar el registro de acceso.', 'warning')

    setGuardando(true)
    try {
      const frescos = await registrosAccesoApi.listar({ en_predio: 'true' })
      const adentroAhora = (Array.isArray(frescos) ? frescos : []).filter(a => a.vehiculo && normalizarPlaca(a.vehiculo.placa))

      if (adentroAhora.some(a => normalizarPlaca(a.vehiculo.placa) === placaNorm)) {
        await cargar()
        return Swal.fire('Vehículo ya está dentro', `La placa ${placaNorm} ya figura dentro del conjunto. No se puede ingresar de nuevo hasta registrar su salida.`, 'warning')
      }

      if (!placaFija) {
        const ocupadosAhora = adentroAhora.filter(a => !fijasMap.has(normalizarPlaca(a.vehiculo.placa))).length
        if (cupo !== null && ocupadosAhora >= cupo) {
          await cargar()
          return Swal.fire('Parqueaderos llenos', `El límite de parqueaderos para visitantes es ${cupo} y todos están ocupados. Registra la salida de un vehículo antes de dejar ingresar otro.`, 'warning')
        }
      }

      // 1. Resolver o crear PersonaAcceso
      const docNum = documento.trim() || `VIS-${Date.now()}`
      const personasFound = await personasApi.listar({ documento: docNum })
      let personaId = personasFound?.[0]?._id
      if (!personaId) {
        const creada = await personasApi.crear({
          primer_nombre: nombre.trim(),
          primer_apellido: apellido.trim() || 'Visitante',
          documento: { tipo: 'CC', numero: docNum },
          tipo_persona: placaFija ? 'residente' : 'visitante'
        })
        personaId = creada._id
      }

      // 2. Resolver o crear Vehiculo
      const vehsFound = await vehiculosApi.listar({ placa: placaNorm })
      const exacto = (Array.isArray(vehsFound) ? vehsFound : []).find(v => normalizarPlaca(v.placa) === placaNorm)
      let vehiculoId = exacto?._id
      if (!vehiculoId) {
        const creadoV = await vehiculosApi.crear({ placa: placaNorm, tipo: 'automóvil' })
        vehiculoId = creadoV._id
      }

      // 3. Crear RegistroAcceso
      await registrosAccesoApi.crear({
        turno: turnoId,
        persona: personaId,
        vehiculo: vehiculoId,
        apartamento_destino: destino.trim()
      })

      toast(placaFija ? `Vehículo fijo de ${placaFija.propietario}` : 'Vehículo de visitante registrado')
      setNombre(''); setApellido(''); setDocumento(''); setDestino(''); setPlaca('')
      await cargar()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    } finally {
      setGuardando(false)
    }
  }

  const registrarSalida = async (a) => {
    const visitanteNombre = a.persona ? `${a.persona.primer_nombre || ''} ${a.persona.primer_apellido || ''}`.trim() : 'Visitante'
    const r = await Swal.fire({
      title: '¿Registrar salida?',
      text: `Sale el vehículo ${a.vehiculo?.placa} (${visitanteNombre}).`,
      icon: 'question', showCancelButton: true,
      confirmButtonText: 'Sí, registrar salida', cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return
    try {
      await registrosAccesoApi.registrarSalida(a._id)
      toast('Salida registrada')
      await cargar()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const qp = normalizarPlaca(busqueda)
    return accesos.filter(a => {
      const estOk = verFiltro === 'todos' || !a.hora_salida
      const nombreVis = a.persona ? `${a.persona.primer_nombre || ''} ${a.persona.primer_apellido || ''}` : ''
      const placaStr = a.vehiculo?.placa || ''
      const txtOk = !q || `${nombreVis} ${a.apartamento_destino || ''} ${placaStr}`.toLowerCase().includes(q) || (qp && normalizarPlaca(placaStr).includes(qp))
      return estOk && txtOk
    })
  }, [accesos, verFiltro, busqueda])

  const claseCupo = lleno ? 'alert-danger' : (disponibles !== null && disponibles <= 2) ? 'alert-warning' : 'alert-success'

  return (
    <section className="panel-section">
      {cupo !== null && (
        <div className={`alert ${claseCupo} border-0 shadow-sm d-flex align-items-center justify-content-between flex-wrap gap-2`}>
          <span><i className="bi bi-p-square-fill me-2"></i><strong>Parqueaderos de visitantes:</strong> {ocupados} ocupados de {cupo}</span>
          <strong>{lleno ? 'LLENO: no pueden ingresar más vehículos de visitantes' : `${disponibles} disponible(s)`}</strong>
        </div>
      )}

      <div className="panel-card">
        <span className="eyebrow">VEHÍCULOS DE VISITANTES</span>
        <h3 className="h5 mb-3">Registrar ingreso de un vehículo</h3>
        <form onSubmit={handleSubmit} className="row g-3">
          <div className="col-md-2">
            <label className="form-label fw-semibold small">Placa</label>
            <input className="form-control" placeholder="Ej: ABC123" value={placa} onChange={e => setPlaca(e.target.value)} required />
            {placaFija && (
              <small className="text-success fw-semibold d-block mt-1">
                <i className="bi bi-patch-check-fill me-1"></i>Fijo: {placaFija.propietario}{placaFija.parqueadero ? ` · ${placaFija.parqueadero}` : ''}
              </small>
            )}
          </div>
          <div className="col-md-2">
            <label className="form-label fw-semibold small">Documento</label>
            <input className="form-control" placeholder="CC / Doc" value={documento} onChange={e => setDocumento(e.target.value)} required />
          </div>
          <div className="col-md-2">
            <label className="form-label fw-semibold small">Nombre</label>
            <input className="form-control" placeholder="Nombre" value={nombre} onChange={e => setNombre(e.target.value)} required />
          </div>
          <div className="col-md-2">
            <label className="form-label fw-semibold small">Apellido</label>
            <input className="form-control" placeholder="Apellido" value={apellido} onChange={e => setApellido(e.target.value)} required />
          </div>
          <div className="col-md-2">
            <label className="form-label fw-semibold small">Destino / Apto</label>
            <input className="form-control" placeholder="Ej: Apto 501" value={destino} onChange={e => setDestino(e.target.value)} required />
          </div>
          <div className="col-md-2">
            <label className="form-label fw-semibold small">Turno</label>
            <select className="form-select" value={turnoId} onChange={e => setTurnoId(e.target.value)} required>
              <option value="">Seleccionar...</option>
              {turnos.map(t => (
                <option key={t._id} value={t._id}>
                  {t.puesto_vigilancia?.nombre_identificador || 'Turno'} · {t.empleado?.nombre || ''}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 text-end">
            <button className="btn btn-primary px-4" disabled={guardando}>
              <i className="bi bi-arrow-right-circle-fill me-2"></i>{guardando ? '...' : 'Registrar Ingreso'}
            </button>
          </div>
        </form>
      </div>

      <div className="panel-card mt-4">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
          <h3 className="h5 mb-0">Vehículos registrados</h3>
          <div className="d-flex gap-2 flex-wrap">
            <span className="badge bg-success">Dentro: {dentro.length}</span>
            <span className="badge bg-secondary">Cargados: {accesos.length}</span>
          </div>
        </div>

        {error && <div className="alert alert-warning border-0">{error}</div>}

        <div className="filters-bar mb-3">
          <div>
            <label>Mostrar</label>
            <select className="form-select form-select-sm" value={verFiltro} onChange={e => setVerFiltro(e.target.value)}>
              <option value="dentro">Solo los que están dentro</option>
              <option value="todos">Todos (con salidas)</option>
            </select>
          </div>
          <div>
            <label>Buscar</label>
            <input className="form-control form-control-sm" placeholder="Placa, visitante o destino..." value={busqueda} onChange={e => setBusqueda(e.target.value)} />
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead><tr><th>Ingreso</th><th>Placa</th><th>Visitante</th><th>Destino</th><th>Turno / Vigilante</th><th>Estado</th><th className="text-end">Acciones</th></tr></thead>
            <tbody>
              {visibles.map(a => {
                const adentro = !a.hora_salida
                const placaStr = a.vehiculo?.placa || ''
                const esFijo = fijasMap.has(normalizarPlaca(placaStr))
                const nombreVis = a.persona ? `${a.persona.primer_nombre || ''} ${a.persona.primer_apellido || ''}`.trim() : '—'
                return (
                  <tr key={a._id}>
                    <td>{hora(a.hora_entrada)}</td>
                    <td><span className="badge bg-dark">{placaStr}</span>{esFijo && <span className="badge bg-primary ms-2">Fijo</span>}</td>
                    <td className="fw-semibold">{nombreVis}</td>
                    <td>{a.apartamento_destino}</td>
                    <td>{a.turno?.puesto_vigilancia?.nombre_identificador || '—'}</td>
                    <td>{adentro ? <span className="badge bg-success">Dentro</span> : <span className="badge bg-secondary">Salió {hora(a.hora_salida)}</span>}</td>
                    <td className="text-end">
                      {adentro && <button className="btn btn-sm btn-outline-primary" onClick={() => registrarSalida(a)}><i className="bi bi-box-arrow-right me-1"></i>Salida</button>}
                    </td>
                  </tr>
                )
              })}
              {!visibles.length && (
                <tr><td colSpan="7" className="text-center py-4 text-muted">{cargando ? 'Cargando...' : 'No hay vehículos para mostrar.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
