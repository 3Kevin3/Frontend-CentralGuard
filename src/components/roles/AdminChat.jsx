import { useCallback, useEffect, useRef, useState } from 'react'
import { mensajesApi } from '../../services/centralguardApi'
import Swal from 'sweetalert2'

const normalizar = (v) => String(v || '').trim().toLowerCase()

const esChatSupAdmin = (m) => {
  const r = normalizar(m.remitente)
  const d = normalizar(m.destinatario)
  return (r === 'supervisor' && d === 'administrador') || (r === 'administrador' && d === 'supervisor')
}

const hora = (f) => {
  if (!f) return 'Reciente'
  try {
    return new Date(f).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true })
  } catch { return 'Reciente' }
}

export default function AdminChat() {
  const [mensajes, setMensajes] = useState([])
  const [nuevoMensaje, setNuevoMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const finRef = useRef(null)

  const cargar = useCallback(async () => {
    try {
      const data = await mensajesApi.listar()
      setMensajes((Array.isArray(data) ? data : []).filter(esChatSupAdmin))
    } catch {
      // Silencioso en polling
    }
  }, [])

  useEffect(() => {
    cargar()
    const t = setInterval(cargar, 5000)
    return () => clearInterval(t)
  }, [cargar])

  useEffect(() => { finRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [mensajes])

  const enviar = async () => {
    const contenido = nuevoMensaje.trim()
    if (!contenido) return
    setEnviando(true)
    try {
      const data = await mensajesApi.crear({
        remitente: 'Administrador',
        destinatario: 'Supervisor',
        mensaje: contenido
      })
      setMensajes(prev => [...prev, data])
      setNuevoMensaje('')
    } catch (error) {
      Swal.fire('No se pudo enviar', error.message || 'Error', 'error')
    } finally {
      setEnviando(false)
    }
  }

  const editar = async (id, textoActual) => {
    const { value } = await Swal.fire({
      title: 'Editar mensaje', input: 'textarea', inputValue: textoActual,
      showCancelButton: true, confirmButtonText: 'Guardar', cancelButtonText: 'Cancelar'
    })
    if (value && value.trim() !== textoActual) {
      try {
        await mensajesApi.actualizar(id, { mensaje: value.trim() })
        setMensajes(prev => prev.map(m => m._id === id ? { ...m, mensaje: value.trim() } : m))
      } catch {
        Swal.fire('Error', 'No se pudo editar el mensaje.', 'error')
      }
    }
  }

  const eliminar = async (id) => {
    const r = await Swal.fire({
      title: '¿Eliminar mensaje?', text: 'Esta acción no se puede deshacer.', icon: 'warning',
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar'
    })
    if (!r.isConfirmed) return
    try {
      await mensajesApi.eliminar(id)
      setMensajes(prev => prev.filter(m => m._id !== id))
    } catch {
      Swal.fire('Error', 'No se pudo eliminar el mensaje.', 'error')
    }
  }

  return (
    <div className="chat-card">
      <div className="chat-header">
        <div className="d-flex align-items-center gap-2">
          <div className="chat-avatar">S</div>
          <div>
            <strong className="d-block">Chat Interno</strong>
            <small className="text-light opacity-75">Administrador ↔ Supervisor</small>
          </div>
        </div>
      </div>

      <div className="chat-messages">
        {mensajes.length === 0 && <p className="text-muted text-center mb-0">Aún no hay mensajes.</p>}
        {mensajes.map(m => {
          const propio = normalizar(m.remitente) === 'administrador'
          const texto = m.mensaje || m.contenido
          return (
            <div key={m._id} className={`message-row ${propio ? 'message-own' : 'message-other'}`}>
              <div className="message-bubble">
                <p className="mb-1">{texto}</p>
                <div className="message-footer">
                  <span className="message-time">{hora(m.createdAt || m.fecha)}</span>
                  {propio && (
                    <div className="chat-actions">
                      <button className="chat-btn-action" onClick={() => editar(m._id, texto)}>Editar</button>
                      <button className="chat-btn-action" onClick={() => eliminar(m._id)}>Eliminar</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
        <div ref={finRef} />
      </div>

      <div className="p-3 chat-input-bar d-flex gap-2">
        <input
          type="text" className="form-control" placeholder="Escribe un mensaje al Supervisor..."
          value={nuevoMensaje} onChange={e => setNuevoMensaje(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && enviar()}
        />
        <button className="btn btn-primary px-4" onClick={enviar} disabled={enviando}>Enviar</button>
      </div>
    </div>
  )
}
