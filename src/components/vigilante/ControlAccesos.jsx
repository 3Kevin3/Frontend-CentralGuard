import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  parqueaderosApi,
  personasApi,
  registrosAccesoApi,
  turnosApi,
  vehiculosApi
} from '../../services/centralguardApi'
import Swal from 'sweetalert2'

const TIPOS_PERSONA = ['visitante', 'residente', 'domiciliario', 'proveedor', 'empleado']
const normalizarPlaca = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
const toast = (title) => Swal.fire({ toast: true, position: 'top-end', icon: 'success', title, timer: 2000, showConfirmButton: false })
const hora = (f) => f ? new Date(f).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null

export default function ControlAccesos({ usuario }) {
  const idUsuario = usuario?._id || usuario?.idusuario
  const [accesos, setAccesos] = useState([])
  const [turnos, setTurnos] = useState([])
  const [turnoId, setTurnoId] = useState('')
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [documento, setDocumento] = useState('')
  const [tipoPersona, setTipoPersona] = useState('visitante')
  const [destino, setDestino] = useState('')
  const [placa, setPlaca] = useState('')
  const [editId, setEditId] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const [fijos, setFijos] = useState([])
  const [cupo, setCupo] = useState(null)
  const [dentro, setDentro] = useState([])

  const recargar = useCallback(async () => {
    try {
      const [regData, fData, cfgData, tData] = await Promise.all([
        registrosAccesoApi.listar(),
        vehiculosApi.listar({ es_fijo: 'true', activo: 'true' }),
        parqueaderosApi.getConfig(),
        turnosApi.listar({ empleado: idUsuario })
      ])
      const listaReg = Array.isArray(regData) ? regData : []
      setAccesos(listaReg)
      setDentro(listaReg.filter(a => a.vehiculo && normalizarPlaca(a.vehiculo.placa) && !a.hora_salida))
      setFijos(Array.isArray(fData) ? fData : [])
      setCupo(cfgData?.cupo_visitantes ?? null)

      const listaTurnos = Array.isArray(tData) ? tData : []
      setTurnos(listaTurnos)
      setTurnoId(prev => {
        if (prev && listaTurnos.some(t => t._id === prev)) return prev
        const activo = listaTurnos.find(t => ['aceptado', 'activo', 'programado'].includes(t.estado)) || listaTurnos[0]
        return activo?._id || ''
      })
    } catch {
      // silencioso en recarga
    }
  }, [idUsuario])

  useEffect(() => {
    recargar()
    const t = setInterval(recargar, 15000)
    return () => clearInterval(t)
  }, [recargar])

  const fijasMap = useMemo(() => new Map(fijos.map(f => [normalizarPlaca(f.placa), f])), [fijos])
  const ocupados = dentro.filter(a => !fijasMap.has(normalizarPlaca(a.vehiculo?.placa))).length
  const disponibles = cupo === null ? null : Math.max(cupo - ocupados, 0)
  const lleno = cupo !== null && ocupados >= cupo
  const placaFija = fijasMap.get(normalizarPlaca(placa))

  useEffect(() => {
    if (placaFija && !editId) {
      const partes = String(placaFija.propietario || '').trim().split(/\s+/)
      setNombre(n => n || partes[0] || '')
      setApellido(ap => ap || partes.slice(1).join(' ') || 'Propietario')
      setDestino(d => d || placaFija.destino || '')
      setTipoPersona('residente')
    }
  }, [placaFija, editId])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!editId && !turnoId) {
      return Swal.fire('Sin turno', 'Necesitas tener un turno asignado para registrar accesos.', 'warning')
    }
    const placaNorm = normalizarPlaca(placa)

    setGuardando(true)
    try {
      if (placaNorm) {
        const frescos = await registrosAccesoApi.listar({ en_predio: 'true' })
        const adentroAhora = (Array.isArray(frescos) ? frescos : []).filter(a => a.vehiculo && normalizarPlaca(a.vehiculo.placa))
        if (adentroAhora.some(a => normalizarPlaca(a.vehiculo.placa) === placaNorm && a._id !== editId)) {
          await recargar()
          return Swal.fire('Vehículo ya está dentro', `La placa ${placaNorm} ya figura dentro del conjunto. No se puede ingresar de nuevo hasta registrar su salida.`, 'warning')
        }
        if (!editId && !placaFija) {
          const ocupadosAhora = adentroAhora.filter(a => !fijasMap.has(normalizarPlaca(a.vehiculo.placa))).length
          if (cupo !== null && ocupadosAhora >= cupo) {
            await recargar()
            return Swal.fire('Parqueaderos llenos', `El límite de parqueaderos para visitantes es ${cupo} y todos están ocupados. Registra la salida de un vehículo antes de dejar ingresar otro.`, 'warning')
          }
        }
      }

      let vehiculoId = null
      if (placaNorm) {
        const vehsFound = await vehiculosApi.listar({ placa: placaNorm })
        const exacto = (Array.isArray(vehsFound) ? vehsFound : []).find(v => normalizarPlaca(v.placa) === placaNorm)
        if (exacto) {
          vehiculoId = exacto._id
        } else {
          const creadoV = await vehiculosApi.crear({ placa: placaNorm, tipo: 'automóvil' })
          vehiculoId = creadoV._id
        }
      }

      if (editId) {
        await registrosAccesoApi.actualizar(editId, {
          apartamento_destino: destino.trim(),
          vehiculo: vehiculoId
        })
        Swal.fire({ icon: 'success', title: '¡Actualizado!', text: 'Acceso modificado', timer: 1500, showConfirmButton: false })
        setEditId(null)
      } else {
        const docNum = documento.trim() || `VIS-${Date.now()}`
        const personasFound = await personasApi.listar({ documento: docNum })
        let personaId = personasFound?.[0]?._id
        if (!personaId) {
          const creadaP = await personasApi.crear({
            primer_nombre: nombre.trim(),
            primer_apellido: apellido.trim() || 'Visitante',
            documento: { tipo: 'CC', numero: docNum },
            tipo_persona: tipoPersona
          })
          personaId = creadaP._id
        }

        await registrosAccesoApi.crear({
          turno: turnoId,
          persona: personaId,
          vehiculo: vehiculoId,
          apartamento_destino: destino.trim()
        })

        Swal.fire({
          icon: 'success',
          title: '¡Ingreso Autorizado!',
          text: placaFija ? `Vehículo fijo de ${placaFija.propietario}` : 'Visitante registrado en portería',
          timer: 1500, showConfirmButton: false
        })
      }
      setNombre(''); setApellido(''); setDocumento(''); setTipoPersona('visitante'); setDestino(''); setPlaca('')
      await recargar()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    } finally {
      setGuardando(false)
    }
  }

  const registrarSalida = async (a) => {
    const visitanteNom = a.persona ? `${a.persona.primer_nombre || ''} ${a.persona.primer_apellido || ''}`.trim() : 'Visitante'
    const r = await Swal.fire({
      title: '¿Registrar salida?',
      text: `Sale ${a.vehiculo?.placa ? `el vehículo ${a.vehiculo.placa}` : visitanteNom} (${visitanteNom}).`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, registrar salida',
      cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return

    try {
      await registrosAccesoApi.registrarSalida(a._id)
      toast('Salida registrada')
      await recargar()
    } catch (err) {
      Swal.fire('Error', err.message, 'error')
    }
  }

  const prepararEdicion = (item) => {
    setEditId(item._id)
    setNombre(item.persona?.primer_nombre || '')
    setApellido(item.persona?.primer_apellido || '')
    setDocumento(item.persona?.documento?.numero || '')
    setTipoPersona(item.persona?.tipo_persona || 'visitante')
    setDestino(item.apartamento_destino || '')
    setPlaca(item.vehiculo?.placa || '')
  }

  const claseCupo = lleno ? 'alert-danger' : (disponibles !== null && disponibles <= 2) ? 'alert-warning' : 'alert-success'

  return (
    <div className="p-4">
      <div className="d-flex align-items-center justify-content-between p-4 mb-4 rounded-4 text-white shadow-sm" style={{ background: 'linear-gradient(135deg, #198754 0%, #146c43 100%)' }}>
        <div className="d-flex align-items-center">
          <div className="bg-white bg-opacity-20 p-3 rounded-3 me-3 fs-2 d-flex align-items-center justify-content-center" style={{ width: '60px', height: '60px' }}>
            <i className="bi bi-car-front-fill"></i>
          </div>
          <div>
            <h3 className="fw-bold mb-0">Control de Accesos</h3>
            <small className="text-white-50">Registro peatonal, visitantes y vehículos</small>
          </div>
        </div>
        <span className="badge bg-white text-success px-3 py-2 rounded-pill fw-bold shadow-sm">
          <i className="bi bi-shield-check me-1"></i> Monitoreo de Entrada
        </span>
      </div>

      {cupo !== null && (
        <div className={`alert ${claseCupo} border-0 shadow-sm rounded-4 d-flex align-items-center justify-content-between flex-wrap gap-2`}>
          <span>
            <i className="bi bi-p-square-fill me-2"></i>
            <strong>Parqueaderos de visitantes:</strong> {ocupados} ocupados de {cupo}
          </span>
          <strong>{lleno ? 'LLENO: no pueden ingresar más vehículos de visitantes' : `${disponibles} disponible(s)`}</strong>
        </div>
      )}

      <div className="card border-0 shadow-sm rounded-4 mb-4 overflow-hidden">
        <div className="card-body p-4 bg-white">
          <h6 className="fw-bold text-muted text-uppercase mb-3 small tracking-wide">
            <i className="bi bi-person-plus-fill text-success me-2"></i>
            {editId ? 'Editar Registro de Visitante' : 'Registrar Ingreso de Visitante / Vehículo'}
          </h6>
          <form onSubmit={handleSubmit} className="row g-3">
            {!editId && (
              <div className="col-md-3">
                <label className="form-label fw-semibold small text-secondary">Turno activo</label>
                <select className="form-select bg-light" value={turnoId} onChange={e => setTurnoId(e.target.value)} required>
                  <option value="">Selecciona turno...</option>
                  {turnos.map(t => (
                    <option key={t._id} value={t._id}>
                      {String(t.fecha || '').slice(0, 10)} · {t.puesto_vigilancia?.nombre_identificador || 'Puesto'} ({t.estado})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="col-md-3">
              <label className="form-label fw-semibold small text-secondary">Nombre</label>
              <input className="form-control bg-light" placeholder="Primer nombre" value={nombre} onChange={e => setNombre(e.target.value)} required disabled={!!editId} />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold small text-secondary">Apellido</label>
              <input className="form-control bg-light" placeholder="Primer apellido" value={apellido} onChange={e => setApellido(e.target.value)} required disabled={!!editId} />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold small text-secondary">Documento</label>
              <input className="form-control bg-light" placeholder="N° documento" value={documento} onChange={e => setDocumento(e.target.value)} required disabled={!!editId} />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold small text-secondary">Tipo de persona</label>
              <select className="form-select bg-light text-capitalize" value={tipoPersona} onChange={e => setTipoPersona(e.target.value)} disabled={!!editId}>
                {TIPOS_PERSONA.map(tp => <option key={tp} value={tp}>{tp}</option>)}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold small text-secondary">Destino / Apto</label>
              <input className="form-control bg-light" placeholder="Ej: Apto 501" value={destino} onChange={e => setDestino(e.target.value)} required />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold small text-secondary">Placa (Opcional)</label>
              <input className="form-control bg-light" placeholder="Ej: ABC123" value={placa} onChange={e => setPlaca(e.target.value)} />
              {placaFija && !editId && (
                <small className="text-success fw-semibold">
                  <i className="bi bi-patch-check-fill me-1"></i>
                  Vehículo fijo de {placaFija.propietario}{placaFija.parqueadero ? ` · Parq. ${placaFija.parqueadero}` : ''}
                </small>
              )}
            </div>
            <div className="col-md-3 d-flex align-items-end gap-2">
              <button className={`btn w-100 py-2 fw-bold rounded-3 shadow-sm ${editId ? 'btn-warning text-dark' : 'btn-success'}`} disabled={guardando}>
                <i className={`bi ${editId ? 'bi-save' : 'bi-arrow-right-circle-fill'} me-2`}></i>
                {guardando ? '...' : editId ? 'Guardar' : 'Ingresar'}
              </button>
              {editId && (
                <button type="button" className="btn btn-outline-secondary py-2" onClick={() => { setEditId(null); setNombre(''); setApellido(''); setDocumento(''); setDestino(''); setPlaca('') }}>
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="bg-light text-secondary border-bottom">
              <tr className="small text-uppercase tracking-wider">
                <th className="py-3 ps-4">Hora de Ingreso</th>
                <th className="py-3">Visitante</th>
                <th className="py-3">Destino</th>
                <th className="py-3">Placa Vehículo</th>
                <th className="py-3">Estado</th>
                <th className="py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="border-0">
              {accesos.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-5 text-muted">
                    <i className="bi bi-shield-slash fs-1 d-block mb-2 text-opacity-50"></i>
                    No hay ingresos activos registrados.
                  </td>
                </tr>
              ) : (
                accesos.map(a => {
                  const placaStr = a.vehiculo?.placa || ''
                  const tieneVehiculo = !!normalizarPlaca(placaStr)
                  const adentro = !a.hora_salida
                  const esFijo = tieneVehiculo && fijasMap.has(normalizarPlaca(placaStr))
                  const nombreVis = a.persona ? `${a.persona.primer_nombre || ''} ${a.persona.primer_apellido || ''}`.trim() : '—'
                  return (
                    <tr key={a._id}>
                      <td className="ps-4 fw-medium text-dark">
                        <i className="bi bi-clock-history me-2 text-success"></i>
                        {hora(a.hora_entrada) || 'Reciente'}
                      </td>
                      <td className="fw-bold text-dark">
                        {nombreVis}
                        {a.persona?.documento?.numero && <small className="d-block text-muted fw-normal">Doc: {a.persona.documento.numero}</small>}
                      </td>
                      <td><span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-20 px-3 py-2 rounded-3">{a.apartamento_destino}</span></td>
                      <td>
                        {tieneVehiculo ? <span className="badge bg-dark px-3 py-2">{placaStr}</span> : <span className="text-muted small">Peatonal</span>}
                        {esFijo && <span className="badge bg-primary ms-2">Fijo</span>}
                      </td>
                      <td>
                        {adentro
                          ? <span className="badge bg-success">Dentro</span>
                          : <span className="badge bg-secondary">Salió {hora(a.hora_salida)}</span>}
                      </td>
                      <td className="text-center">
                        {adentro && (
                          <button className="btn btn-sm btn-outline-success rounded-3 px-3 shadow-sm me-2" onClick={() => registrarSalida(a)}>
                            <i className="bi bi-box-arrow-right me-1"></i> Salida
                          </button>
                        )}
                        <button className="btn btn-sm btn-outline-warning rounded-3 px-3 shadow-sm" onClick={() => prepararEdicion(a)}>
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
