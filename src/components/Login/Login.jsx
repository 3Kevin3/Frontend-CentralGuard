import { useState } from 'react';
import { authApi } from '../../services/centralguardApi';
import { setSession } from '../../services/api';

export default function Login({ onLoginSuccess }) {
  const [usuarioInput, setUsuarioInput] = useState('');
  const [contrasenaInput, setContrasenaInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const correo = usuarioInput.trim().toLowerCase();
    const contrasenia = contrasenaInput.trim();

    try {
      const res = await authApi.login(correo, contrasenia);
      const u = res.usuario;
      setSession(res.token, u);

      if (u.rol === 'administrador') {
        onLoginSuccess(u, '/admin');
      } else if (u.rol === 'supervisor') {
        onLoginSuccess(u, '/supervisor');
      } else if (u.rol === 'vigilante') {
        onLoginSuccess(u, '/vigilante');
      } else {
        onLoginSuccess(u, '/');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Usuario o contraseña incorrectos.');
    }
  };

  return (
    <form onSubmit={handleLogin}>
      <h2>Iniciar Sesión</h2>
      {errorMsg && <p style={{ color: 'red' }}>{errorMsg}</p>}
      <input
        type="email"
        placeholder="Correo electrónico"
        value={usuarioInput}
        onChange={(e) => setUsuarioInput(e.target.value)}
      />
      <input
        type="password"
        placeholder="Contraseña"
        value={contrasenaInput}
        onChange={(e) => setContrasenaInput(e.target.value)}
      />
      <button type="submit">Ingresar</button>
    </form>
  );
}
