# Análisis Técnico, Requerimientos y Catálogo Modular de CentralGuard

> [!NOTE]
> Este documento se elaboró a partir de la inspección directa del código fuente del repositorio `Frontend-CentralGuard` (`package.json`, `index.html`, `src/App.jsx`, `src/supabase/client.js`, componentes de `src/components/`, hojas de estilo CSS y archivos legados).

---

## 1. Resumen Ejecutivo

**CentralGuard** es una aplicación web SPA (*Single Page Application*) orientada a la **gestión digital de seguridad, vigilancia y portería** para conjuntos residenciales, copropiedades y complejos empresariales. El sistema busca reemplazar las minutas físicas en papel mediante módulos especializados en la nube respaldados por **Supabase** (PostgreSQL + RPC + Supabase Realtime).

La plataforma opera bajo un modelo de **control de acceso basado en 3 roles**:
1. **Administrador (`admin`, rol `1`)**: gestión de cuentas, aprobación de registros, auditoría y cierre de turnos, administración de puestos, conjuntos, cupos de parqueadero, vehículos fijos, información laboral del personal y chat con supervisión.
2. **Supervisor (`supervisor`, rol `2`)**: monitoreo operativo, gestión y registro de novedades, programación de turnos, emisión de advertencias disciplinarias, gestión de inventario/activos de dotación, supervisión de objetos perdidos y pedidos, registro de vehículos visitantes y chat con administración.
3. **Vigilante (`vigilante`, rol `3`)**: aceptación/terminación de turnos asignados, control de accesos peatonales y vehiculares, reporte de novedades, registro de recorridos/rondas, custodia y entrega de objetos perdidos, recepción/entrega de pedidos y consulta de dotación asignada.

---

## 2. Análisis Técnico Detallado del Proyecto

### 2.1 Stack Tecnológico y Dependencias

Según [package.json](../package.json), [vite.config.js](../vite.config.js) e [index.html](../index.html):

| Capa | Tecnología / Paquete | Versión | Uso en el proyecto |
| :--- | :--- | :--- | :--- |
| Framework UI | `react` / `react-dom` | `^19.2.8` | Construcción de vistas, estado local y hooks (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`, `createPortal`) |
| Empaquetador | `vite` + `@vitejs/plugin-react` | `^8.3.0` / `^6.1.1` | Servidor de desarrollo y build de producción |
| BaaS / Base de Datos | `@supabase/supabase-js` | `^2.116.0` | Consultas CRUD PostgREST, llamadas RPC y canales Realtime (`postgres_changes`) |
| Framework CSS | `bootstrap` + CDN `bootstrap-icons` | `^5.3.8` / `1.11.3` | Grillas, formularios, tablas, modales e iconografía |
| Tablas Avanzadas | `react-data-table-component` | `^8.10.0` | Tablas paginadas y ordenables en gestión de novedades y programación de turnos del supervisor |
| Alertas y Modales | `sweetalert2` | `^11.26.25` | Confirmaciones, formularios emergentes (`Swal.fire`), toasts y validaciones |
| Calidad de Código | `eslint` + plugins React | `^10.10.0` | Reglas recomendadas de JS, `react-hooks` y `react-refresh` |

### 2.2 Arquitectura Lógica y Flujo de Navegación

- **SPA sin enrutador URL**: No utiliza `react-router-dom`. La vista activa se controla completamente en memoria dentro de [App.jsx](../src/App.jsx):
  - Si `usuarioLogueado` es `null`, renderiza la **Landing Page pública** (`Navbar`, Hero con vista previa en vivo estática, tarjetas de módulos, bloque de supervisión, formulario de contacto y modales de Login / Registro / Recuperación de contraseña).
  - Si existe `usuarioLogueado`, renderiza el **Dashboard Shell** (`sidebar` + `topbar` + `dashboard-content`) y cambia entre secciones mediante estados locales (`subSeccionVigilante`, `subSeccionSupervisor`, `subSeccionAdmin`).
- **Persistencia de sesión**: Se almacena un JSON con `{ idusuario, email, nombre, rol }` en `sessionStorage` bajo la clave `'centralguard_user'` (limpiando explícitamente cualquier sesión antigua en `localStorage`).
- **Normalización de roles**: La función `normalizeRole()` en [App.jsx](../src/App.jsx#L18-L23) convierte IDs (`1`, `2`, `3`) o nombres de rol (`admin`, `superv`, etc.) a `'admin'`, `'supervisor'` o `'vigilante'`.
- **Tematización dinámica por rol**: Mediante `document.body.dataset.role` y [roles-theme.css](../src/roles-theme.css), el sistema adapta paleta de colores, patrón de fondo, radios de borde y comportamiento responsivo (específicamente el cajón lateral móvil para `admin`).

### 2.3 Modelo de Datos Inferido (Supabase / PostgreSQL)

A partir de las consultas y mutaciones presentes en el código fuente, la base de datos en Supabase contempla las siguientes tablas y funciones RPC:

#### Tablas operativas y administrativas

| Tabla | Columnas observadas en el código | Módulos que la consumen / modifican |
| :--- | :--- | :--- |
| `usuarios` | `idusuario`, `idroles`, `usuario`, `contrasena`, `nombre`, `apellido`, `estado_registro` (`pendiente`, `aprobado`, `rechazado`) | `App.jsx`, `AdminPanel.jsx`, `ValidacionRegistros.jsx`, `SupervisorPanel.jsx` |
| `roles` | `idroles`, `nombre_rol`, `nombre` | `App.jsx`, `AdminPanel.jsx`, `ValidacionRegistros.jsx` |
| `personal` | `id`, `nombre_completo`, `documento`, `cargo`, `telefono`, `direccion`, `fecha_ingreso` | `AdminPanel.jsx` |
| `conjuntos` | `id`, `nombre`, `nit`, `ciudad`, `direccion`, `telefono`, `estado` (`activo`/`inactivo`) | `AdminPanel.jsx` |
| `puestos` | `id`, `nombre`, `descripcion`, `idconjunto`, `estado` (`activo`/`inactivo`) | `AdminPanel.jsx`, `SupervisorPanel.jsx` |
| `turnos` | `id`, `idusuario`, `vigilante`, `supervisor`, `fecha`, `hora_inicio`, `hora_fin`, `puesto`, `observaciones`, `estado` (`programado`, `aceptado`, `terminado`, `cerrado`), `fecha_aceptacion`, `fecha_terminado`, `nota_terminado`, `fecha_cierre`, `cerrado_por`, `observacion_cierre` | `AdminPanel.jsx`, `SupervisorPanel.jsx`, `ModalProgramarTurno.jsx`, `LibroRondas.jsx` |
| `accesos` | `id`, `idusuario`, `nombre_visitante`, `destino`, `placa`, `fecha_ingreso`, `fecha_salida` | `ControlAccesos.jsx`, `SupervisorVehiculos.jsx`, `AdminPanel.jsx` |
| `vehiculos_fijos` | `id`, `placa`, `propietario`, `destino`, `parqueadero`, `estado` (`activo`/`inactivo`) | `AdminPanel.jsx`, `ControlAccesos.jsx`, `SupervisorVehiculos.jsx` |
| `parqueaderos_config` | `id` (registro fijo `1`), `cupo_visitantes` (`integer \| null`) | `AdminPanel.jsx`, `ControlAccesos.jsx`, `SupervisorVehiculos.jsx` |
| `novedades` | `id` (o `idnovedades`/`idnovedad`), `idusuario`, `titulo`, `tipo_novedad`, `prioridad`, `descripcion`, `vigilante`, `nombre_vigilante`, `estado` (`Pendiente`, `En proceso`, `Resuelta`), `fecha`, `hora` | `RegistroNovedades.jsx`, `SupervisorPanel.jsx`, `VigilantePanel.jsx` (legado) |
| `rondas` | `id`, `idusuario`, `vigilante`, `sector`, `observaciones`, `fecha_hora` | `RegistroRecorrido.jsx` |
| `ronda` | `idronda`, `estado` | `SupervisorPanel.jsx` (métricas de resumen), `VigilantePanel.jsx` (legado) |
| `asistencias` | `estado` (`tarde`, `ausente`) | `SupervisorPanel.jsx` (métricas de resumen) |
| `objetos_perdidos` | `id`, `idusuario`, `articulo`, `ubicacion_hallazgo`, `estado` (`en_custodia`/`entregado`), `entregado_a`, `fecha_registro` | `ObjetosPerdidos.jsx`, `SupervisorObjetosPerdidos.jsx` |
| `pedidos` | `id`, `idusuario`, `nombre_pedido`, `destinatario`, `descripcion`, `estado` (`recibido`/`entregado`), `fecha_recepcion` | `ControlPedidos.jsx`, `SupervisorPedidos.jsx` |
| `equipos` | `id`, `idusuario`, `equipo`, `codigo`, `estado` (`Nuevo`, `Bueno`, `Regular`, `Dañado`), `responsable`, `fecha_entrega`, `asignado_por` | `SupervisorActivos.jsx`, `MisEquipos.jsx` |
| `advertencias` | `id`, `idusuario`, `vigilante`, `supervisor`, `motivo`, `descripcion`, `nivel` (`Leve`, `Moderado`, `Grave`), `fecha` | `SupervisorAdvertencias.jsx` |
| `mensajes_internos` | `id`, `remitente`, `destinatario`, `mensaje`, `contenido`, `fecha`, `created_at` | `AdminChat.jsx`, `SupervisorPanel.jsx`, `VigilantePanel.jsx` (legado) |

#### Funciones RPC en Supabase
- `fn_validar_login(p_usuario, p_contrasena)`: valida credenciales contra el hash almacenado en la base de datos sin exponer contraseñas al frontend.
- `fn_restablecer_contrasena(p_usuario, p_nombre, p_apellido, p_nueva)`: verifica identidad mediante correo/usuario + nombre + apellido y actualiza la contraseña.

### 2.4 Sincronización en Tiempo Real

El proyecto combina suscripciones a canales **Supabase Realtime** (`postgres_changes`) con **polling de respaldo cada 15 segundos** (`setInterval`):
- **Tiempo real activo**: `turnos`, `accesos`, `novedades`, `mensajes_internos`, `objetos_perdidos`, `pedidos`.
- **Respaldo por intervalo (15s)**: `ContadorPendientes`, `ValidacionRegistros`, `LibroRondas`, `ControlAccesos`, `ObjetosPerdidos`, `ControlPedidos`, `MisEquipos`, `SupervisorObjetosPerdidos`, `SupervisorPedidos`, `SupervisorVehiculos`.
- **Eventos de ventana**: `window.dispatchEvent(new Event('registros-actualizados'))` para sincronizar el contador de registros pendientes en la barra lateral de administración.

### 2.5 Hallazgos Técnicos, Inconsistencias y Deuda Técnica

> [!WARNING]
> Los siguientes hallazgos se detectaron directamente al auditar el código fuente y son clave para la evolución del sistema:

1. **Archivos legados desconectados del flujo principal**:
   - [index.js](../index.js): prototipo inicial en Vanilla JS con `localStorage` (`usuarios_sistema`) y redirección a archivos `.html` inexistentes en Vite.
   - [Login.jsx](../src/components/Login/Login.jsx): componente obsoleto que importa `../supabaseClient` (ruta rota; el cliente actual es [client.js](../src/supabase/client.js)) y no valida `estado_registro`.
   - [VigilantePanel.jsx](../src/components/roles/VigilantePanel.jsx): panel antiguo no importado en `App.jsx`. Incluye un chat `Vigilante ↔ Supervisor` que ordena por `created_at`, mientras `AdminChat` y `SupervisorPanel` ordenan por `fecha`.
2. **Dualidad de tablas para rondas (`rondas` vs `ronda`)**:
   - [RegistroRecorrido.jsx](../src/components/vigilante/RegistroRecorrido.jsx) inserta y consulta en la tabla `rondas`.
   - [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L135) consulta la tabla `ronda` (en singular) para los indicadores de rondas realizadas/pendientes.
3. **Campo de documento no persistido en el registro**:
   - En [App.jsx](../src/App.jsx#L167-L174), el modal de registro solicita `Número de Documento` (`regDocumento`), pero al insertar en `usuarios` este campo no se envía.
4. **Asignación automática de rol por subcadena de correo**:
   - En `handleRegistro` ([App.jsx](../src/App.jsx#L163-L165)), si el correo contiene `'admin'` o `'supervisor'` asigna `idroles` `1` o `2` respectivamente; si un usuario externo incluye esas palabras en su correo, quedaría preasignado a un rol superior aunque sujeto a aprobación administrativa.
5. **Formulario de contacto sin backend**:
   - El formulario "Contáctenos" en [App.jsx](../src/App.jsx#L489-L505) solo dispara una alerta local `Swal.fire` sin guardar en Supabase ni enviar correo.
6. **Responsividad asimétrica en el menú móvil**:
   - El botón `menu-toggle` y el cajón deslizante en [roles-theme.css](../src/roles-theme.css#L249-L324) tienen reglas bajo el selector `body[data-role="admin"]`, dejando sin estilos móviles específicos de cajón al sidebar de `supervisor` y `vigilante`.
7. **Variables de entorno y enlace roto en HTML**:
   - [.env](../.env) se encuentra vacío en el workspace.
   - [index.html](../index.html#L6) contiene un `<link>` con sintaxis Markdown accidental en la línea 6 (aunque la línea 8 carga correctamente Bootstrap Icons).
   - No existen archivos `.sql` locales en el repo (p. ej. `sql/admin_parqueaderos_y_turnos.sql` referenciado en [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L1054)).

---

## 3. Arquitectura Jerárquica de Módulos

```mermaid
flowchart TD
    CG["CentralGuard Frontend (SPA)"]
    CG --> M1["MOD-01: Portal Público, Autenticación y Control de Acceso"]
    CG --> M2["MOD-02: Administración Central"]
    CG --> M3["MOD-03: Supervisión Operativa"]
    CG --> M4["MOD-04: Operación de Vigilancia"]
    CG --> M5["MOD-05: Infraestructura Transversal y Legado"]

    M1 --> M1_1["MOD-01.01 Landing y Navegación Pública"]
    M1 --> M1_2["MOD-01.02 Contacto Comercial"]
    M1 --> M1_3["MOD-01.03 Autenticación y Sesión"]
    M1 --> M1_4["MOD-01.04 Registro de Usuarios"]
    M1 --> M1_5["MOD-01.05 Recuperación de Contraseña"]
    M1 --> M1_6["MOD-01.06 Dashboard Shell y Navegación por Rol"]

    M2 --> M2_1["MOD-02.01 Métricas Globales Admin"]
    M2 --> M2_2["MOD-02.02 Validación de Registros"]
    M2 --> M2_3["MOD-02.03 Gestión de Cuentas"]
    M2 --> M2_4["MOD-02.04 Auditoría y Cierre de Turnos"]
    M2 --> M2_5["MOD-02.05 Gestión de Puestos"]
    M2 --> M2_6["MOD-02.06 Gestión de Conjuntos"]
    M2 --> M2_7["MOD-02.07 Parqueaderos de Visitantes"]
    M2 --> M2_8["MOD-02.08 Vehículos Fijos"]
    M2 --> M2_9["MOD-02.09 Información Laboral"]
    M2 --> M2_10["MOD-02.10 Chat Admin-Supervisor"]

    M3 --> M3_1["MOD-03.01 Resumen Operativo"]
    M3 --> M3_2["MOD-03.02 Gestión de Novedades"]
    M3 --> M3_3["MOD-03.03 Registro Directo de Novedades"]
    M3 --> M3_4["MOD-03.04 Programación de Turnos"]
    M3 --> M3_5["MOD-03.05 Advertencias Disciplinarias"]
    M3 --> M3_6["MOD-03.06 Gestión de Activos/Equipos"]
    M3 --> M3_7["MOD-03.07 Supervisión de Objetos Perdidos"]
    M3 --> M3_8["MOD-03.08 Supervisión de Pedidos"]
    M3 --> M3_9["MOD-03.09 Vehículos de Visitantes"]
    M3 --> M3_10["MOD-03.10 Chat Supervisor-Admin"]

    M4 --> M4_1["MOD-04.01 Libro de Rondas y Turnos"]
    M4 --> M4_2["MOD-04.02 Control de Accesos y Placas"]
    M4 --> M4_3["MOD-04.03 Registro de Novedades"]
    M4 --> M4_4["MOD-04.04 Registro de Recorrido"]
    M4 --> M4_5["MOD-04.05 Objetos Perdidos"]
    M4 --> M4_6["MOD-04.06 Control de Pedidos"]
    M4 --> M4_7["MOD-04.07 Mis Equipos Asignados"]

    M5 --> M5_1["MOD-05.01 Cliente Supabase y Entorno"]
    M5 --> M5_2["MOD-05.02 Motor Realtime y Polling"]
    M5 --> M5_3["MOD-05.03 Tematización por Rol"]
    M5 --> M5_4["MOD-05.04 Componentes Legados"]
```

---

## 4. Requerimientos Funcionales (RF)

| Código | Nombre del Requerimiento | Descripción Detallada | Rol / Actor | Módulo(s) Asociado(s) |
| :--- | :--- | :--- | :--- | :--- |
| **RF-01** | Visualización de portal informativo y contacto | El sistema debe presentar una landing page pública con barra de navegación, vista previa operativa, catálogo de módulos y un formulario de contacto con validación de campos obligatorios. | Visitante / Público | `MOD-01.01`, `MOD-01.02` |
| **RF-02** | Autenticación segura mediante RPC | El sistema debe validar el usuario/correo y contraseña invocando la función remota `fn_validar_login`, recuperando luego los datos del perfil sin incluir la contraseña ni su hash. | Todos los roles | `MOD-01.03` |
| **RF-03** | Bloqueo por estado de registro | El sistema debe impedir el acceso al panel si `estado_registro` es `'pendiente'` o `'rechazado'`, mostrando mensajes informativos diferenciados al usuario. | Todos los roles | `MOD-01.03`, `MOD-02.02` |
| **RF-04** | Registro de nuevas cuentas con aprobación previa | El sistema debe permitir el autorregistro de usuarios almacenando la cuenta en estado `'pendiente'` e impidiendo correos o usuarios duplicados (`23505`). | Nuevo usuario | `MOD-01.04` |
| **RF-05** | Restablecimiento de contraseña verificado | El sistema debe permitir cambiar la contraseña verificando coincidencia de nueva contraseña/confirmación y validando usuario, nombre y apellido vía `fn_restablecer_contrasena`. | Todos los roles | `MOD-01.05` |
| **RF-06** | Cierre de sesión y aislamiento por rol | El sistema debe renderizar dinámicamente el menú y las vistas permitidas según el rol normalizado (`admin`, `supervisor`, `vigilante`) y permitir cerrar sesión previa confirmación limpiando `sessionStorage`. | Todos los roles | `MOD-01.03`, `MOD-01.06` |
| **RF-07** | Validación administrativa de cuentas | El administrador debe visualizar conteos de cuentas pendientes, aprobadas y rechazadas (incluyendo badge dinámico en el menú lateral), filtrar/buscar cuentas y aprobar o rechazar registros. | Administrador | `MOD-02.02` |
| **RF-08** | Administración y consulta de usuarios | El administrador debe listar cuentas del sistema, filtrar por rol, buscar por nombre/usuario, consultar ficha detallada y eliminar cuentas (protegiendo la propia cuenta y al último administrador). | Administrador | `MOD-02.03` |
| **RF-09** | Gestión CRUD de conjuntos y puestos | El administrador debe crear, editar, buscar, activar/inactivar y eliminar conjuntos residenciales y puestos de trabajo vinculados; al renombrar un puesto, debe propagar el nombre a los turnos existentes. | Administrador | `MOD-02.05`, `MOD-02.06` |
| **RF-10** | Gestión de información laboral del personal | El administrador debe registrar y eliminar empleados en la tabla `personal` con documento, nombre completo, cargo, teléfono, dirección y fecha de ingreso. | Administrador | `MOD-02.09` |
| **RF-11** | Configuración de cupo de parqueaderos visitantes | El administrador debe definir, modificar o eliminar el límite máximo de vehículos visitantes simultáneos (`parqueaderos_config`) y visualizar ocupación, disponibilidad y vehículos dentro en tiempo real. | Administrador | `MOD-02.07` |
| **RF-12** | Gestión de vehículos fijos | El administrador debe registrar, editar, buscar, activar/inactivar y eliminar vehículos fijos (placa única normalizada, propietario, destino, parqueadero) que quedan exentos del cupo de visitantes. | Administrador | `MOD-02.08` |
| **RF-13** | Programación de turnos a vigilantes | El supervisor debe buscar y seleccionar vigilantes aprobados, elegir fecha, horario, puesto activo e instrucciones, y asignar turnos dirigidos exclusivamente al vigilante seleccionado. | Supervisor | `MOD-03.04` |
| **RF-14** | Eliminación controlada de turnos programados | El supervisor debe poder eliminar únicamente turnos que permanezcan en estado `'programado'`, impidiendo borrar turnos ya aceptados, terminados o cerrados. | Supervisor | `MOD-03.04` |
| **RF-15** | Ciclo de aceptación y entrega de turnos por vigilante | El vigilante debe consultar sus turnos asignados (hoy en adelante o en curso), aceptar turnos el día correspondiente (`aceptado`) y finalizarlos (`terminado`) registrando una nota opcional de entrega. | Vigilante | `MOD-04.01` |
| **RF-16** | Revisión, cierre y reapertura de turnos | El administrador debe filtrar turnos (abiertos, por cerrar, cerrados, fecha, búsqueda), ver su trazabilidad completa, cerrar turnos (normal o forzado con observación) y reabrir turnos cerrados a su estado previo. | Administrador | `MOD-02.04` |
| **RF-17** | Tablero de resumen operativo de supervisión | El supervisor debe visualizar métricas consolidadas de rondas realizadas/pendientes, llegadas tarde, ausencias y total de novedades registradas. | Supervisor | `MOD-03.01` |
| **RF-18** | Reporte y edición de novedades operativas | El vigilante debe registrar y editar novedades propias con título, prioridad (`baja`, `media`, `alta`) y descripción; el supervisor debe poder registrar novedades directas, filtrarlas, cambiarles el estado (`Pendiente`, `En proceso`, `Resuelta`) y eliminarlas. | Vigilante / Supervisor | `MOD-03.02`, `MOD-03.03`, `MOD-04.03` |
| **RF-19** | Registro de recorridos en libro digital | El vigilante debe registrar y editar sus recorridos indicando sector recorrido y observaciones, generando historial cronológico asociado a su usuario. | Vigilante | `MOD-04.04` |
| **RF-20** | Control de accesos peatonales y vehiculares | El vigilante debe registrar y editar ingresos de visitantes (nombre, destino, placa opcional), y tanto vigilante como supervisor deben registrar ingresos y salidas vehiculares con autocompletado de vehículos fijos, bloqueo de placa duplicada dentro y validación de cupo de parqueaderos. | Vigilante / Supervisor | `MOD-04.02`, `MOD-03.09` |
| **RF-21** | Gestión de objetos perdidos | El vigilante debe registrar, editar y marcar como entregados los objetos hallados en custodia; el supervisor debe monitorear en tiempo real todos los objetos filtrando por vigilante, estado y fecha, y poder eliminarlos. | Vigilante / Supervisor | `MOD-04.05`, `MOD-03.07` |
| **RF-22** | Control de pedidos y deliveries | El vigilante debe registrar, editar y actualizar el estado (`recibido` / `entregado`) de pedidos recibidos en portería; el supervisor debe supervisarlos con filtros y capacidad de eliminación. | Vigilante / Supervisor | `MOD-04.06`, `MOD-03.08` |
| **RF-23** | Gestión de activos y dotación de equipos | El supervisor debe crear equipos en inventario, actualizar su estado físico (`Nuevo`, `Bueno`, `Regular`, `Dañado`), asignarlos o reasignarlos a vigilantes y eliminarlos; el vigilante debe visualizar sus equipos asignados. | Supervisor / Vigilante | `MOD-03.06`, `MOD-04.07` |
| **RF-24** | Registro de advertencias disciplinarias | El supervisor debe registrar llamados de atención contra vigilantes indicando motivo, descripción y gravedad (`Leve`, `Moderado`, `Grave`), consultar contadores/filtros por historial y eliminar registros. | Supervisor | `MOD-03.05` |
| **RF-25** | Mensajería interna Administrador ↔ Supervisor | El administrador y el supervisor deben intercambiar mensajes en tiempo real en un chat bidireccional, con soporte para editar y eliminar mensajes propios. | Administrador / Supervisor | `MOD-02.10`, `MOD-03.10` |

---

## 5. Requerimientos No Funcionales (RNF)

| Código | Categoría | Descripción y Criterio Verificable | Módulos Impactados |
| :--- | :--- | :--- | :--- |
| **RNF-01** | Seguridad - Confidencialidad | Las consultas a la tabla `usuarios` desde el frontend nunca deben seleccionar ni exponer la columna `contrasena` (hash/salt); la verificación debe ejecutarse exclusivamente en PostgreSQL vía RPC `fn_validar_login`. | `MOD-01.03`, `MOD-02.02`, `MOD-02.03`, `MOD-03.04` |
| **RNF-02** | Seguridad - Prevención XSS | Todo texto proveniente de la base de datos inyectado en plantillas HTML de `SweetAlert2` en administración debe ser sanitizado mediante escape de caracteres especiales (`esc()`). | `MOD-02.03`..`MOD-02.08` |
| **RNF-03** | Seguridad - Gestión de Sesión | La sesión activa debe almacenarse en `sessionStorage` (aislada al ciclo de vida de la pestaña) y purgar residuos previos de `localStorage`. | `MOD-01.03` |
| **RNF-04** | Integridad y Concurrencia | Las transiciones críticas de estado (`turnos` en aceptación/cierre/reapertura y `accesos` en registro de salida o doble ingreso de placa) deben aplicar verificación optimista sobre el estado previo y revalidación fresca contra BD antes de confirmar. | `MOD-02.04`, `MOD-03.09`, `MOD-04.01`, `MOD-04.02` |
| **RNF-05** | Disponibilidad y Tiempo Real | Los módulos operativos críticos (`turnos`, `accesos`, `novedades`, `mensajes_internos`, `objetos_perdidos`, `pedidos`) deben reflejar cambios mediante `postgres_changes` de Supabase Realtime y contar con respaldo automático por polling cada `15 s` si el canal WebSocket no está disponible. | `MOD-05.02` y todos los operativos |
| **RNF-06** | Usabilidad y Experiencia de Rol | La interfaz debe adaptar automáticamente su identidad visual (paleta CSS, radios, patrón de fondo y acentos) según `body[data-role]` (`vigilante`, `supervisor`, `admin`) y proveer retroalimentación inmediata mediante toasts y diálogos de confirmación para acciones destructivas. | `MOD-01.06`, `MOD-05.03` |
| **RNF-07** | Compatibilidad y Diseño Responsivo | El portal público y el panel de administración deben adaptarse a pantallas de escritorio, tablet (`<= 991px`) y móvil (`<= 575px`) con menú lateral deslizable y pestañas con scroll horizontal; debe extenderse el mismo soporte móvil a `supervisor` y `vigilante`. | `MOD-01.06`, `MOD-05.03` |
| **RNF-08** | Rendimiento en Consultas | Las consultas iniciales deben ejecutarse en paralelo (`Promise.all`), los listados históricos voluminosos como vehículos en supervisión deben acotarse (`limit(300)`), y los filtros en memoria deben memorizarse con `useMemo`. | `MOD-02`, `MOD-03`, `MOD-04` |
| **RNF-09** | Portabilidad y Configuración | Las credenciales y URL del backend Supabase deben inyectarse exclusivamente mediante variables de entorno Vite (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`), registrando error explícito si faltan. | `MOD-05.01` |
| **RNF-10** | Mantenibilidad y Resiliencia de Errores | Los componentes deben traducir códigos de error PostgreSQL/PostgREST comunes (`23505`, `23503`, `42P01`, `42703`, `PGRST204`, `PGRST205`) a mensajes accionables en español y aislar errores por recurso para no bloquear todo el panel. | `MOD-02`, `MOD-03`, `MOD-04` |

---

## 6. Desglose Detallado de Módulos, Submódulos y Fichas Técnicas

---

### MÓDULO PADRE `MOD-01`: Portal Público, Autenticación y Control de Acceso

| Campo | Especificación |
| :--- | :--- |
| **Código** | `MOD-01` |
| **Nombre** | Portal Público, Autenticación y Control de Acceso |
| **Archivos fuente** | [src/App.jsx](../src/App.jsx), [src/components/Navbar.jsx](../src/components/Navbar.jsx), [src/App.css](../src/App.css) |
| **Actores** | Visitante no autenticado, Vigilante, Supervisor, Administrador |
| **Descripción** | Punto de entrada de la aplicación. Gestiona la landing page comercial, la autenticación contra Supabase, el registro de aspirantes, la recuperación de credenciales, la persistencia de sesión y el enrutamiento lógico hacia los paneles por rol. |
| **Submódulos derivados** | `MOD-01.01`, `MOD-01.02`, `MOD-01.03`, `MOD-01.04`, `MOD-01.05`, `MOD-01.06` |
| **RF / RNF asociados** | `RF-01` a `RF-06` / `RNF-01`, `RNF-03`, `RNF-06`, `RNF-07` |

#### Ficha `MOD-01.01` — Landing Page Informativa y Navegación Pública
- **Código / Nombre**: `MOD-01.01` — *Landing Page Informativa y Navegación Pública*
- **Módulo Padre**: `MOD-01`
- **Archivo(s)**: [Navbar.jsx](../src/components/Navbar.jsx), [App.jsx](../src/App.jsx#L325-L479)
- **Actor(es)**: Público general / Visitante
- **Objetivo**: Presentar la propuesta de valor de CentralGuard y sus módulos operativos con navegación fluida por anclas.
- **Entradas**: Clics en enlaces (`INICIO`, `¿PARA QUÉ FUNCIONA?`, `CONTÁCTENOS`) y botones CTA (`Registrarse`, `Iniciar Sesión`, `Explora las Funciones`).
- **Proceso**: `scrollToSection(id)` ejecuta `scrollIntoView({ behavior: 'smooth' })`; los botones de acceso abren los modales correspondientes. Muestra tarjetas estáticas de actividad en vivo y los 5 módulos destacados.
- **Salidas**: Desplazamiento suave a secciones o apertura de modales de acceso/registro.
- **Tablas / RPCs**: Ninguna.
- **Requerimientos**: `RF-01`, `RNF-06`, `RNF-07`.

#### Ficha `MOD-01.02` — Formulario de Contacto Comercial
- **Código / Nombre**: `MOD-01.02` — *Formulario de Contacto Comercial*
- **Módulo Padre**: `MOD-01`
- **Archivo(s)**: [App.jsx](../src/App.jsx#L480-L508)
- **Actor(es)**: Público general / Cliente potencial
- **Objetivo**: Capturar solicitudes de implementación de CentralGuard para copropiedades.
- **Entradas**: Nombre completo, correo electrónico, mensaje o solicitud (todos `required`).
- **Proceso**: Al enviar el formulario intercepta `onSubmit`, previene recarga y dispara `Swal.fire('¡Enviado!', ...)`. *(Nota: actualmente no persiste en BD ni envía correo).*
- **Salidas**: Notificación visual de envío exitoso.
- **Tablas / RPCs**: Ninguna (pendiente de integración backend).
- **Requerimientos**: `RF-01`.

#### Ficha `MOD-01.03` — Inicio de Sesión y Gestión de Sesión por Rol
- **Código / Nombre**: `MOD-01.03` — *Inicio de Sesión y Gestión de Sesión por Rol*
- **Módulo Padre**: `MOD-01`
- **Archivo(s)**: [App.jsx](../src/App.jsx#L52-L156), [App.jsx](../src/App.jsx#L519-L578)
- **Actor(es)**: Vigilante, Supervisor, Administrador
- **Objetivo**: Autenticar usuarios de forma segura, validar su estado de aprobación y establecer la sesión activa.
- **Entradas**: Usuario o correo (`emailInput`), contraseña (`passwordInput`) con toggle de visibilidad (`verPassword`).
- **Proceso**:
  1. Invoca `supabase.rpc('fn_validar_login', { p_usuario, p_contrasena })`.
  2. Consulta `usuarios` (sin contraseña) y verifica `estado_registro` (`pendiente` / `rechazado` bloquean ingreso).
  3. Consulta `roles` para resolver el nombre del rol y lo normaliza (`normalizeRole`).
  4. Almacena `{ idusuario, email, nombre, rol }` en estado y `sessionStorage`.
- **Salidas**: Acceso al dashboard del rol correspondiente, alerta de bienvenida o bloqueo informativo.
- **Tablas / RPCs**: RPC `fn_validar_login`, tablas `usuarios`, `roles`.
- **Requerimientos**: `RF-02`, `RF-03`, `RF-06`, `RNF-01`, `RNF-03`.

#### Ficha `MOD-01.04` — Registro de Nuevos Usuarios con Aprobación Pendiente
- **Código / Nombre**: `MOD-01.04` — *Registro de Nuevos Usuarios con Aprobación Pendiente*
- **Módulo Padre**: `MOD-01`
- **Archivo(s)**: [App.jsx](../src/App.jsx#L158-L195), [App.jsx](../src/App.jsx#L580-L614)
- **Actor(es)**: Nuevo usuario / Aspirante
- **Objetivo**: Permitir la creación de cuentas nuevas sujetas a validación por el administrador.
- **Entradas**: Nombre (`regNombre`), Apellido (`regApellido`), Documento (`regDocumento`), Correo (`regCorreo`), Contraseña (`regPassword`).
- **Proceso**: Determina `idRolAsignado` (`1` si correo incluye `'admin'`, `2` si `'supervisor'`, por defecto `3`), inserta en `usuarios` con `estado_registro: 'pendiente'`. Maneja error de unicidad `23505`. *(Nota: `regDocumento` se solicita en UI pero no se incluye en el `insert` actual).*
- **Salidas**: Registro creado en estado pendiente y mensaje informativo al usuario.
- **Tablas / RPCs**: Tabla `usuarios` (`INSERT`).
- **Requerimientos**: `RF-04`, `RNF-10`.

#### Ficha `MOD-01.05` — Restablecimiento de Contraseña
- **Código / Nombre**: `MOD-01.05` — *Restablecimiento de Contraseña*
- **Módulo Padre**: `MOD-01`
- **Archivo(s)**: [App.jsx](../src/App.jsx#L197-L231), [App.jsx](../src/App.jsx#L616-L653)
- **Actor(es)**: Usuario registrado
- **Objetivo**: Permitir al usuario recuperar el acceso cambiando su contraseña tras confirmar sus datos personales.
- **Entradas**: Usuario o correo (`recUsuario`), Nombre (`recNombre`), Apellido (`recApellido`), Nueva contraseña (`recNueva`, mín. 6 caracteres), Confirmación (`recConfirmar`).
- **Proceso**: Valida igualdad entre `recNueva` y `recConfirmar`; invoca `supabase.rpc('fn_restablecer_contrasena', ...)`. Si retorna `true`, limpia campos, prellena el usuario en el modal de login y lo abre.
- **Salidas**: Contraseña actualizada en BD y redirección al modal de inicio de sesión.
- **Tablas / RPCs**: RPC `fn_restablecer_contrasena`.
- **Requerimientos**: `RF-05`.

#### Ficha `MOD-01.06` — Dashboard Shell, Menú Lateral Adaptativo y Cierre de Sesión
- **Código / Nombre**: `MOD-01.06` — *Dashboard Shell, Menú Lateral Adaptativo y Cierre de Sesión*
- **Módulo Padre**: `MOD-01`
- **Archivo(s)**: [App.jsx](../src/App.jsx#L233-L323), [roles-theme.css](../src/roles-theme.css)
- **Actor(es)**: Vigilante, Supervisor, Administrador
- **Objetivo**: Proveer la estructura contenedora de navegación lateral, barra superior con indicador de estado operativo, conmutación de submódulos por rol y cierre seguro de sesión.
- **Entradas**: Rol activo (`rol`), sección seleccionada, botón hamburguesa móvil (`menuAbierto`), acción de `Cerrar sesión`.
- **Proceso**: Renderiza opciones de menú exclusivas del rol (`vigilante`: 6 vistas; `supervisor`: 10 vistas; `admin`: 2 vistas principales + pestañas internas), aplica `data-role` al `<body>` y confirma logout con `Swal.fire` antes de limpiar `sessionStorage`.
- **Salidas**: Vista activa del submódulo seleccionado o retorno a la landing pública tras logout.
- **Tablas / RPCs**: Indirectamente `ContadorPendientes` (`usuarios`).
- **Requerimientos**: `RF-06`, `RNF-03`, `RNF-06`, `RNF-07`.

---

### MÓDULO PADRE `MOD-02`: Administración Central del Sistema

| Campo | Especificación |
| :--- | :--- |
| **Código** | `MOD-02` |
| **Nombre** | Administración Central del Sistema |
| **Archivos fuente** | [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx), [ValidacionRegistros.jsx](../src/components/roles/ValidacionRegistros.jsx), [AdminChat.jsx](../src/components/roles/AdminChat.jsx) |
| **Actores** | Administrador (`rol === 'admin'`) |
| **Descripción** | Consola administrativa integral para gobierno de cuentas, aprobación de registros, cierre de turnos, parametrización de puestos, conjuntos, parqueaderos, vehículos fijos, personal y comunicación con supervisión. |
| **Submódulos derivados** | `MOD-02.01` a `MOD-02.10` |
| **RF / RNF asociados** | `RF-07` a `RF-12`, `RF-16`, `RF-25` / `RNF-01`, `RNF-02`, `RNF-04`, `RNF-05`, `RNF-08`, `RNF-10` |

#### Ficha `MOD-02.01` — Tablero de Métricas Globales de Administración
- **Código / Nombre**: `MOD-02.01` — *Tablero de Métricas Globales de Administración*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L96-L149), [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L701-L735)
- **Actor(es)**: Administrador
- **Objetivo**: Presentar un resumen cuantitativo en tiempo real del estado del sistema y navegar entre sus 8 pestañas administrativas.
- **Entradas**: Carga paralela (`Promise.all`) de 9 recursos de Supabase + actualizaciones en vivo por Realtime (`turnos`, `accesos`) + botón manual `Actualizar datos`.
- **Proceso**: Calcula tarjetas KPI: total de `usuarios`, `turnosAbiertos` (`estado !== 'cerrado'`), `puestos`, `conjuntos`, ocupación de parqueaderos (`ocupados / cupo ?? '∞'`) y `personal`. Muestra badges de alerta en pestañas (`turnosPorCerrar`, `lleno`).
- **Salidas**: 6 tarjetas estadísticas y barra de navegación por pestañas.
- **Tablas / RPCs**: `usuarios`, `roles`, `personal`, `conjuntos`, `puestos`, `turnos`, `vehiculos_fijos`, `parqueaderos_config`, `accesos`.
- **Requerimientos**: `RNF-05`, `RNF-08`, `RNF-10`.

#### Ficha `MOD-02.02` — Validación y Aprobación de Registros de Usuarios
- **Código / Nombre**: `MOD-02.02` — *Validación y Aprobación de Registros de Usuarios*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [ValidacionRegistros.jsx](../src/components/roles/ValidacionRegistros.jsx)
- **Actor(es)**: Administrador
- **Objetivo**: Revisar, aprobar o rechazar solicitudes de registro nuevas antes de habilitar el inicio de sesión.
- **Entradas**: Filtro de estado (`pendiente`, `rechazado`, `aprobado`, `todos`), búsqueda por nombre/correo, acción `Aceptar` o `Rechazar`.
- **Proceso**: Consulta `usuarios` y `roles` cada `15s` y bajo demanda. Solicita confirmación con `Swal.fire`, actualiza `estado_registro` (`'aprobado'` o `'rechazado'`) y emite el evento `registros-actualizados` para refrescar `ContadorPendientes` en el menú lateral.
- **Salidas**: Cuenta habilitada o bloqueada; actualización del contador rojo de pendientes en sidebar.
- **Tablas / RPCs**: `usuarios` (`SELECT`, `UPDATE`), `roles` (`SELECT`).
- **Requerimientos**: `RF-03`, `RF-07`, `RNF-01`, `RNF-05`.

#### Ficha `MOD-02.03` — Gestión y Consulta de Cuentas de Usuario
- **Código / Nombre**: `MOD-02.03` — *Gestión y Consulta de Cuentas de Usuario*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L211-L264), [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L737-L774)
- **Actor(es)**: Administrador
- **Objetivo**: Consultar las cuentas registradas en el sistema, inspeccionar su detalle y depurar cuentas no deseadas.
- **Entradas**: Filtro por rol (`filtroRol`), barra `CampoBusqueda` (`busqueda`), acciones `Ver` y `Eliminar`.
- **Proceso**: `verCuenta` muestra tabla HTML sanitizada con `esc()`. `eliminarCuenta` impide eliminar la propia sesión activa y al último administrador (`idroles === 1`), confirma borrado y maneja errores de integridad referencial (`23503`) o RLS.
- **Salidas**: Modal de detalle de cuenta o eliminación definitiva de `usuarios`.
- **Tablas / RPCs**: `usuarios` (`SELECT`, `DELETE`), `roles` (`SELECT`).
- **Requerimientos**: `RF-08`, `RNF-01`, `RNF-02`, `RNF-10`.

#### Ficha `MOD-02.04` — Auditoría, Cierre y Reapertura de Turnos
- **Código / Nombre**: `MOD-02.04` — *Auditoría, Cierre y Reapertura de Turnos*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L266-L348), [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L776-L843)
- **Actor(es)**: Administrador
- **Objetivo**: Supervisar el ciclo completo de los turnos asignados a vigilantes, cerrar turnos terminados (o forzar cierre) y reabrirlos si es necesario.
- **Entradas**: Filtros (`abiertos`, `por_cerrar`, `cerrados`, `todos`), fecha (`filtroFechaTurno`), búsqueda (`busquedaTurno`), observación de cierre.
- **Proceso**: Calcula estado efectivo (`programado`, `aceptado`, `terminado`, `vencido`/`Sin aceptar`, `cerrado`). `actualizarTurno` aplica bloqueo optimista (`.eq('estado', t.estado)`). `reabrirTurno` restaura `terminado`, `aceptado` o `programado` según marcas temporales previas.
- **Salidas**: Actualización de estado, `fecha_cierre`, `cerrado_por` y `observacion_cierre` en tiempo real.
- **Tablas / RPCs**: `turnos` (`SELECT`, `UPDATE`, Realtime).
- **Requerimientos**: `RF-16`, `RNF-02`, `RNF-04`, `RNF-05`.

#### Ficha `MOD-02.05` — Gestión de Puestos de Trabajo
- **Código / Nombre**: `MOD-02.05` — *Gestión de Puestos de Trabajo*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L350-L435), [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L845-L883)
- **Actor(es)**: Administrador
- **Objetivo**: Administrar el catálogo de puestos de vigilancia disponibles para la programación de turnos.
- **Entradas**: Nombre obligatorio, descripción, conjunto asociado (`idconjunto`), estado (`activo`/`inactivo`), texto de búsqueda.
- **Proceso**: CRUD vía modales `Swal.fire`. Al editar el nombre de un puesto, actualiza automáticamente el campo textual `puesto` en la tabla `turnos`. Antes de eliminar, consulta el conteo de turnos asociados para advertir al administrador.
- **Salidas**: Catálogo de puestos actualizado y disponible para el módulo de programación de turnos.
- **Tablas / RPCs**: `puestos` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`), `turnos` (`SELECT count`, `UPDATE`).
- **Requerimientos**: `RF-09`, `RNF-02`, `RNF-10`.

#### Ficha `MOD-02.06` — Gestión de Conjuntos Residenciales / Copropiedades
- **Código / Nombre**: `MOD-02.06` — *Gestión de Conjuntos Residenciales / Copropiedades*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L437-L511), [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L885-L925)
- **Actor(es)**: Administrador
- **Objetivo**: Registrar y mantener los conjuntos o sedes atendidas por el servicio de seguridad.
- **Entradas**: Nombre obligatorio, NIT, ciudad, dirección, teléfono, estado (`activo`/`inactivo`), búsqueda multi-campo.
- **Proceso**: CRUD con formularios emergentes y validación de nombre obligatorio. Al eliminar advierte que los puestos asociados quedarán sin conjunto asignado.
- **Salidas**: Listado actualizado de conjuntos disponibles para asociar a puestos.
- **Tablas / RPCs**: `conjuntos` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
- **Requerimientos**: `RF-09`, `RNF-02`, `RNF-10`.

#### Ficha `MOD-02.07` — Administración de Cupos de Parqueadero de Visitantes
- **Código / Nombre**: `MOD-02.07` — *Administración de Cupos de Parqueadero de Visitantes*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L513-L569), [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L959-L1001)
- **Actor(es)**: Administrador
- **Objetivo**: Establecer el límite máximo de vehículos visitantes simultáneos y monitorear en vivo la ocupación vehicular del conjunto.
- **Entradas**: Límite entero (`0` a `9999`) o acción `Quitar límite` (`null`).
- **Proceso**: Realiza `upsert` sobre `parqueaderos_config` (`id = 1`). Cruza `accesos` activos (`fecha_salida IS NULL`) contra `vehiculos_fijos` activos para calcular `ocupados` (solo visitantes), `disponibles`, `dentroFijos` y bandera `lleno`.
- **Salidas**: Alerta visual si está lleno, estadísticas de cupo y tabla en vivo de vehículos dentro.
- **Tablas / RPCs**: `parqueaderos_config` (`SELECT`, `UPSERT`), `accesos` (`SELECT`, Realtime), `vehiculos_fijos` (`SELECT`).
- **Requerimientos**: `RF-11`, `RNF-05`, `RNF-10`.

#### Ficha `MOD-02.08` — Gestión de Vehículos Fijos / Residentes
- **Código / Nombre**: `MOD-02.08` — *Gestión de Vehículos Fijos / Residentes*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L571-L660), [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L1003-L1043)
- **Actor(es)**: Administrador
- **Objetivo**: Administrar la lista blanca de vehículos de residentes o personal que no consumen cupo de visitantes y autocompletan datos en portería.
- **Entradas**: Placa (normalizada 5–7 caracteres alfanuméricos), propietario obligatorio, destino, parqueadero asignado, estado (`activo`/`inactivo`), búsqueda.
- **Proceso**: Valida longitud de placa normalizada y unicidad en memoria + BD (`23505`). Cruza con `placasDentro` para indicar en tiempo real si el vehículo se encuentra `Dentro` o `Fuera`.
- **Salidas**: Catálogo de vehículos fijos sincronizado con el control de accesos.
- **Tablas / RPCs**: `vehiculos_fijos` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`), `accesos` (`SELECT`).
- **Requerimientos**: `RF-12`, `RNF-02`, `RNF-10`.

#### Ficha `MOD-02.09` — Gestión de Información Laboral del Personal
- **Código / Nombre**: `MOD-02.09` — *Gestión de Información Laboral del Personal*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L158-L208), [AdminPanel.jsx](../src/components/roles/AdminPanel.jsx#L927-L957)
- **Actor(es)**: Administrador
- **Objetivo**: Mantener la ficha laboral básica de los trabajadores registrados en `personal`.
- **Entradas**: Nombre completo, documento de identidad, cargo, teléfono, dirección (`fecha_ingreso` autogenerada).
- **Proceso**: Creación mediante formulario modal `Swal.fire` y eliminación con confirmación previa.
- **Salidas**: Tabla de personal laboral actualizada.
- **Tablas / RPCs**: `personal` (`SELECT`, `INSERT`, `DELETE`).
- **Requerimientos**: `RF-10`.

#### Ficha `MOD-02.10` — Canal de Mensajería Interna Administrador ↔ Supervisor
- **Código / Nombre**: `MOD-02.10` — *Canal de Mensajería Interna Administrador ↔ Supervisor*
- **Módulo Padre**: `MOD-02`
- **Archivo(s)**: [AdminChat.jsx](../src/components/roles/AdminChat.jsx)
- **Actor(es)**: Administrador
- **Objetivo**: Proveer comunicación directa en tiempo real entre Administrador y Supervisor.
- **Entradas**: Texto del mensaje, acción de editar o eliminar mensaje propio.
- **Proceso**: Filtra `mensajes_internos` donde `(remitente, destinatario)` corresponda a `Supervisor ↔ Administrador`. Inserta con `remitente: 'Administrador'`, `destinatario: 'Supervisor'`. Se suscribe a `postgres_changes` y hace scroll automático al final (`finRef`).
- **Salidas**: Historial de chat en vivo con edición y borrado de mensajes propios.
- **Tablas / RPCs**: `mensajes_internos` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, Realtime).
- **Requerimientos**: `RF-25`, `RNF-05`.

---

### MÓDULO PADRE `MOD-03`: Supervisión Operativa

| Campo | Especificación |
| :--- | :--- |
| **Código** | `MOD-03` |
| **Nombre** | Supervisión Operativa |
| **Archivos fuente** | [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx), [ModalProgramarTurno.jsx](../src/components/roles/ModalProgramarTurno.jsx), [SupervisorAdvertencias.jsx](../src/components/roles/SupervisorAdvertencias.jsx), [SupervisorActivos.jsx](../src/components/roles/SupervisorActivos.jsx), [SupervisorObjetosPerdidos.jsx](../src/components/roles/SupervisorObjetosPerdidos.jsx), [SupervisorPedidos.jsx](../src/components/roles/SupervisorPedidos.jsx), [SupervisorVehiculos.jsx](../src/components/roles/SupervisorVehiculos.jsx) |
| **Actores** | Supervisor (`rol === 'supervisor'`) |
| **Descripción** | Centro de mando táctico para monitorear rondas y asistencias, gestionar novedades, programar turnos, aplicar advertencias disciplinarias, controlar activos/dotación, supervisar portería (objetos, pedidos, vehículos) y chatear con administración. |
| **Submódulos derivados** | `MOD-03.01` a `MOD-03.10` |
| **RF / RNF asociados** | `RF-13`, `RF-14`, `RF-17`, `RF-18`, `RF-20` a `RF-25` / `RNF-04` a `RNF-08` |

#### Ficha `MOD-03.01` — Resumen Operativo e Indicadores de Cumplimiento
- **Código / Nombre**: `MOD-03.01` — *Resumen Operativo e Indicadores de Cumplimiento*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L131-L167), [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L389-L403)
- **Actor(es)**: Supervisor
- **Objetivo**: Mostrar métricas consolidadas del desempeño operativo diario.
- **Entradas**: Registros de `ronda`, `asistencias` y `novedades`.
- **Proceso**: Calcula mediante `useMemo`: `rondasRealizadas` (`completada`/`realizada`), `rondasPendientes` (`pendiente`/`asignada`), `llegadasTarde` (`tarde`), `ausencias` (`ausente`) y `totalNovedades`. *(Nota: consulta la tabla `ronda`, distinta a `rondas` de `MOD-04.04`).*
- **Salidas**: 5 tarjetas `StatCard` con los indicadores operativos.
- **Tablas / RPCs**: `ronda`, `asistencias`, `novedades`.
- **Requerimientos**: `RF-17`, `RNF-08`.

#### Ficha `MOD-03.02` — Gestión, Seguimiento y Filtrado de Novedades
- **Código / Nombre**: `MOD-03.02` — *Gestión, Seguimiento y Filtrado de Novedades*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L169-L272), [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L444-L493)
- **Actor(es)**: Supervisor
- **Objetivo**: Consultar en tiempo real las novedades reportadas, cambiar su estado de atención y depurar registros.
- **Entradas**: Filtros por vigilante, fecha y estado (`Pendiente`, `En proceso`, `Resuelta`); selector de estado en fila; botón eliminar.
- **Proceso**: Renderiza `DataTable` paginada y ordenable. Resuelve dinámicamente la llave primaria (`id`, `idnovedades` o `idnovedad` vía `pkDe()`). Sincroniza novedades nuevas mediante Realtime (`postgres_changes`).
- **Salidas**: Tabla interactiva actualizada y persistencia de estado/eliminación en Supabase.
- **Tablas / RPCs**: `novedades` (`SELECT`, `UPDATE`, `DELETE`, Realtime).
- **Requerimientos**: `RF-18`, `RNF-05`, `RNF-08`.

#### Ficha `MOD-03.03` — Registro Directo de Novedades por Supervisor
- **Código / Nombre**: `MOD-03.03` — *Registro Directo de Novedades por Supervisor*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L184-L209), [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L405-L442)
- **Actor(es)**: Supervisor
- **Objetivo**: Permitir al supervisor crear eventos operativos directamente en el historial de novedades.
- **Entradas**: Tipo de novedad, prioridad (`Baja`, `Media`, `Alta`), vigilante/asignado (por defecto `'Supervisor Directo'`), descripción.
- **Proceso**: Valida campos obligatorios, genera fecha/hora local e inserta en `novedades` con estado `'Pendiente'` pre-poblando tanto `titulo` como `tipo_novedad`.
- **Salidas**: Novedad agregada al inicio de la lista local y almacenada en Supabase.
- **Tablas / RPCs**: `novedades` (`INSERT`).
- **Requerimientos**: `RF-18`.

#### Ficha `MOD-03.04` — Programación y Asignación de Turnos
- **Código / Nombre**: `MOD-03.04` — *Programación y Asignación de Turnos*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L274-L304), [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L495-L521), [ModalProgramarTurno.jsx](../src/components/roles/ModalProgramarTurno.jsx)
- **Actor(es)**: Supervisor
- **Objetivo**: Asignar turnos laborales específicos a vigilantes aprobados sobre puestos activos y gestionar los turnos aún no iniciados.
- **Entradas**: Búsqueda/selección de vigilante aprobado, fecha, `hora_inicio`, `hora_fin`, puesto (activos de BD o lista de respaldo `PUESTOS`), instrucciones opcionales.
- **Proceso**: `ModalProgramarTurno` (renderizado con `createPortal` en `document.body`) filtra vigilantes aprobados (`estado_registro = 'aprobado'`, excluyendo roles 1 y 2) por prefijo de palabra normalizado sin tildes, e inserta en `turnos`. `SupervisorPanel` lista turnos en `DataTable` y solo permite eliminar los que están en estado `'programado'`.
- **Salidas**: Turno asignado al vigilante (notificado en vivo en `LibroRondas`) o eliminado si seguía programado.
- **Tablas / RPCs**: `turnos` (`SELECT`, `INSERT`, `DELETE`), `usuarios` (`SELECT`), `puestos` (`SELECT`).
- **Requerimientos**: `RF-13`, `RF-14`, `RNF-05`.

#### Ficha `MOD-03.05` — Gestión de Advertencias Disciplinarias
- **Código / Nombre**: `MOD-03.05` — *Gestión de Advertencias Disciplinarias*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorAdvertencias.jsx](../src/components/roles/SupervisorAdvertencias.jsx)
- **Actor(es)**: Supervisor
- **Objetivo**: Documentar llamados de atención y faltas disciplinarias por vigilante con clasificación de gravedad.
- **Entradas**: Vigilante destino, motivo, gravedad (`Leve`, `Moderado`, `Grave`), descripción; filtros por vigilante y gravedad.
- **Proceso**: Solicita confirmación vía `Swal.fire` antes de insertar en `advertencias` con fecha local y nombre del supervisor. Calcula contadores resumidos por nivel (`Leves`, `Moderadas`, `Graves`) sobre el vigilante filtrado y permite eliminar advertencias.
- **Salidas**: Registro disciplinario persistido y tabla filtrable con métricas de severidad.
- **Tablas / RPCs**: `advertencias` (`SELECT`, `INSERT`, `DELETE`).
- **Requerimientos**: `RF-24`.

#### Ficha `MOD-03.06` — Gestión de Activos y Dotación de Equipos
- **Código / Nombre**: `MOD-03.06` — *Gestión de Activos y Dotación de Equipos*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorActivos.jsx](../src/components/roles/SupervisorActivos.jsx)
- **Actor(es)**: Supervisor
- **Objetivo**: Inventariar equipos de trabajo (`Radio de comunicación`, `Linterna`, `Uniforme`, `Bastón de seguridad`, `Chaleco reflectivo`, `Llaves`, `Dispositivo móvil`), controlar su estado y asignarlos a vigilantes o bodega.
- **Entradas**: Tipo de equipo, código opcional, estado (`Nuevo`, `Bueno`, `Regular`, `Dañado`), vigilante asignado o bodega; filtros por asignación y texto.
- **Proceso**: Permite alta de equipo, cambio en línea de `estado`, reasignación en línea entre vigilantes o bodega (actualizando `responsable`, `fecha_entrega` y `asignado_por`), y eliminación del inventario. Calcula badges de total, asignados y dañados.
- **Salidas**: Inventario actualizado y visible para el vigilante en `MisEquipos`.
- **Tablas / RPCs**: `equipos` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
- **Requerimientos**: `RF-23`.

#### Ficha `MOD-03.07` — Supervisión de Objetos Perdidos
- **Código / Nombre**: `MOD-03.07` — *Supervisión de Objetos Perdidos*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorObjetosPerdidos.jsx](../src/components/roles/SupervisorObjetosPerdidos.jsx)
- **Actor(es)**: Supervisor
- **Objetivo**: Auditar en tiempo real los objetos en custodia y entregados registrados por los vigilantes.
- **Entradas**: Filtros por vigilante, estado (`en_custodia`, `entregado`), fecha y búsqueda textual (`artículo`, `ubicación`, `entregado_a`).
- **Proceso**: Suscrito a Realtime (`objetos_perdidos`) + polling cada `15s`. Resuelve el nombre del vigilante cruzando `idusuario` con la lista de vigilantes. Permite eliminar registros erróneos previa confirmación.
- **Salidas**: Vista consolidada con badges de total, en custodia y entregados.
- **Tablas / RPCs**: `objetos_perdidos` (`SELECT`, `DELETE`, Realtime).
- **Requerimientos**: `RF-21`, `RNF-05`.

#### Ficha `MOD-03.08` — Supervisión de Pedidos y Deliveries
- **Código / Nombre**: `MOD-03.08` — *Supervisión de Pedidos y Deliveries*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorPedidos.jsx](../src/components/roles/SupervisorPedidos.jsx)
- **Actor(es)**: Supervisor
- **Objetivo**: Monitorear en tiempo real los domicilios y encomiendas recibidos o entregados en portería.
- **Entradas**: Filtros por vigilante, estado (`recibido`, `entregado`), fecha y búsqueda (`nombre_pedido`, `destinatario`, `descripcion`).
- **Proceso**: Suscrito a Realtime (`pedidos`) + polling cada `15s`. Muestra contadores de total, en portería y entregados, y permite eliminar registros confirmando previamente.
- **Salidas**: Tabla supervisada de pedidos de todos los vigilantes.
- **Tablas / RPCs**: `pedidos` (`SELECT`, `DELETE`, Realtime).
- **Requerimientos**: `RF-22`, `RNF-05`.

#### Ficha `MOD-03.09` — Control y Monitoreo de Vehículos de Visitantes por Supervisor
- **Código / Nombre**: `MOD-03.09` — *Control y Monitoreo de Vehículos de Visitantes por Supervisor*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorVehiculos.jsx](../src/components/roles/SupervisorVehiculos.jsx)
- **Actor(es)**: Supervisor
- **Objetivo**: Permitir al supervisor registrar ingresos y salidas vehiculares compartiendo la misma lógica de parqueaderos y vehículos fijos que portería.
- **Entradas**: Placa, nombre del visitante, destino/apto; filtros (`Solo los que están dentro` / `Todos`) y búsqueda.
- **Proceso**: Si la placa coincide con `vehiculos_fijos` activos, autocompleta propietario y destino y no consume cupo. Antes de insertar, reconsulta `accesos` activos para evitar placas duplicadas dentro o superar `cupo_visitantes`. Permite registrar salida atómica (`.is('fecha_salida', null)`). Carga hasta 300 registros recientes y sincroniza por Realtime + polling `15s`.
- **Salidas**: Banner de ocupación de parqueaderos, ingreso registrado o salida marcada.
- **Tablas / RPCs**: `accesos` (`SELECT`, `INSERT`, `UPDATE`, Realtime), `vehiculos_fijos` (`SELECT`), `parqueaderos_config` (`SELECT`).
- **Requerimientos**: `RF-20`, `RNF-04`, `RNF-05`, `RNF-08`.

#### Ficha `MOD-03.10` — Canal de Mensajería Interna Supervisor ↔ Administrador
- **Código / Nombre**: `MOD-03.10` — *Canal de Mensajería Interna Supervisor ↔ Administrador*
- **Módulo Padre**: `MOD-03`
- **Archivo(s)**: [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L306-L342), [SupervisorPanel.jsx](../src/components/roles/SupervisorPanel.jsx#L523-L570)
- **Actor(es)**: Supervisor
- **Objetivo**: Permitir comunicación operativa directa desde el panel del supervisor hacia el administrador.
- **Entradas**: Texto de mensaje, acciones de editar y eliminar sobre mensajes propios.
- **Proceso**: Filtra `mensajes_internos` entre `Supervisor` y `Administrador`, inserta con `remitente: 'Supervisor'`, `destinatario: 'Administrador'`, y actualiza en vivo mediante el canal `supervisor-realtime`.
- **Salidas**: Hilo de conversación sincronizado en tiempo real.
- **Tablas / RPCs**: `mensajes_internos` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, Realtime).
- **Requerimientos**: `RF-25`, `RNF-05`.

---

### MÓDULO PADRE `MOD-04`: Operación de Vigilancia en Puesto

| Campo | Especificación |
| :--- | :--- |
| **Código** | `MOD-04` |
| **Nombre** | Operación de Vigilancia en Puesto |
| **Archivos fuente** | [LibroRondas.jsx](../src/components/vigilante/LibroRondas.jsx), [ControlAccesos.jsx](../src/components/vigilante/ControlAccesos.jsx), [RegistroNovedades.jsx](../src/components/vigilante/RegistroNovedades.jsx), [RegistroRecorrido.jsx](../src/components/vigilante/RegistroRecorrido.jsx), [ObjetosPerdidos.jsx](../src/components/vigilante/ObjetosPerdidos.jsx), [ControlPedidos.jsx](../src/components/vigilante/ControlPedidos.jsx), [MisEquipos.jsx](../src/components/vigilante/MisEquipos.jsx) |
| **Actores** | Vigilante (`rol === 'vigilante'`) |
| **Descripción** | Conjunto de herramientas operativas diarias en portería y recorridos para el personal de vigilancia en turno. |
| **Submódulos derivados** | `MOD-04.01` a `MOD-04.07` |
| **RF / RNF asociados** | `RF-15`, `RF-18` a `RF-23` / `RNF-04`, `RNF-05`, `RNF-06` |

#### Ficha `MOD-04.01` — Libro de Rondas Digital y Ciclo de Turnos Asignados
- **Código / Nombre**: `MOD-04.01` — *Libro de Rondas Digital y Ciclo de Turnos Asignados*
- **Módulo Padre**: `MOD-04`
- **Archivo(s)**: [LibroRondas.jsx](../src/components/vigilante/LibroRondas.jsx)
- **Actor(es)**: Vigilante
- **Objetivo**: Permitir al vigilante visualizar sus turnos programados, aceptarlos al iniciar servicio y terminarlos con nota de entrega.
- **Entradas**: Acción `Aceptar turno` o `Terminar turno` (con `nota_terminado` opcional).
- **Proceso**: Consulta `turnos` del `idusuario` con `fecha >= hoy` o `estado = 'aceptado'`. Impide aceptar turnos futuros (`esFuturo`). Ejecuta actualizaciones condicionales (`.eq('estado', t.estado || 'programado')`) para evitar pisar cierres administrativos. Recibe alertas toast en tiempo real cuando el supervisor asigna un nuevo turno (`INSERT`).
- **Salidas**: Tarjetas de turno actualizadas con horas locales de aceptación y terminación.
- **Tablas / RPCs**: `turnos` (`SELECT`, `UPDATE`, Realtime + polling `15s`).
- **Requerimientos**: `RF-15`, `RNF-04`, `RNF-05`.

#### Ficha `MOD-04.02` — Control de Accesos Peatonales y Vehiculares en Portería
- **Código / Nombre**: `MOD-04.02` — *Control de Accesos Peatonales y Vehiculares en Portería*
- **Módulo Padre**: `MOD-04`
- **Archivo(s)**: [ControlAccesos.jsx](../src/components/vigilante/ControlAccesos.jsx)
- **Actor(es)**: Vigilante
- **Objetivo**: Registrar ingresos peatonales y vehiculares, controlar salidas (incluso de vehículos ingresados por otros turnos) y respetar límites de parqueadero.
- **Entradas**: Nombre del visitante, destino/apto, placa (opcional), acciones de `Editar` (registros propios) y `Salida` (cualquier vehículo dentro).
- **Proceso**: Combina los accesos propios del vigilante con todos los vehículos actualmente dentro (`fecha_salida IS NULL`). Autocompleta propietario y destino si la placa pertenece a `vehiculos_fijos` activos. Revalida en BD antes de guardar para evitar doble entrada de placa y exceso de `cupo_visitantes`.
- **Salidas**: Registro de acceso peatonal/vehicular, alerta de cupo de visitantes y marca de salida sincronizada en vivo.
- **Tablas / RPCs**: `accesos` (`SELECT`, `INSERT`, `UPDATE`, Realtime + polling `15s`), `vehiculos_fijos` (`SELECT`), `parqueaderos_config` (`SELECT`).
- **Requerimientos**: `RF-20`, `RNF-04`, `RNF-05`.

#### Ficha `MOD-04.03` — Registro y Edición de Novedades Operativas
- **Código / Nombre**: `MOD-04.03` — *Registro y Edición de Novedades Operativas*
- **Módulo Padre**: `MOD-04`
- **Archivo(s)**: [RegistroNovedades.jsx](../src/components/vigilante/RegistroNovedades.jsx)
- **Actor(es)**: Vigilante
- **Objetivo**: Reportar incidentes, anomalías o novedades del turno y permitir su corrección mientras existan.
- **Entradas**: Título, prioridad (`baja`, `media`, `alta`), descripción, selección de fila para editar.
- **Proceso**: Inserta en `novedades` con `estado: 'Pendiente'`, `vigilante`, fecha/hora local e `idusuario`. Permite editar únicamente registros pertenecientes al `idusuario` autenticado. Se renderiza en conjunto con `MOD-04.04` en la vista `novedades`.
- **Salidas**: Listado de novedades del vigilante y notificación inmediata al panel del supervisor.
- **Tablas / RPCs**: `novedades` (`SELECT`, `INSERT`, `UPDATE`).
- **Requerimientos**: `RF-18`.

#### Ficha `MOD-04.04` — Registro de Recorridos y Sectores Vigilados
- **Código / Nombre**: `MOD-04.04` — *Registro de Recorridos y Sectores Vigilados*
- **Módulo Padre**: `MOD-04`
- **Archivo(s)**: [RegistroRecorrido.jsx](../src/components/vigilante/RegistroRecorrido.jsx)
- **Actor(es)**: Vigilante
- **Objetivo**: Llevar la bitácora detallada de sectores patrullados y observaciones por recorrido.
- **Entradas**: Sector o área recorrida (obligatorio), observaciones/novedades (opcional), acción de editar.
- **Proceso**: Inserta y actualiza en la tabla `rondas` filtrando por `idusuario`, mostrando historial con fecha/hora, avatar del vigilante, sector y observaciones.
- **Salidas**: Historial tabular de recorridos realizados por el vigilante.
- **Tablas / RPCs**: `rondas` (`SELECT`, `INSERT`, `UPDATE`).
- **Requerimientos**: `RF-19`.

#### Ficha `MOD-04.05` — Registro y Custodia de Objetos Perdidos
- **Código / Nombre**: `MOD-04.05` — *Registro y Custodia de Objetos Perdidos*
- **Módulo Padre**: `MOD-04`
- **Archivo(s)**: [ObjetosPerdidos.jsx](../src/components/vigilante/ObjetosPerdidos.jsx)
- **Actor(es)**: Vigilante
- **Objetivo**: Inventariar pertenencias halladas en el conjunto y registrar su entrega al propietario.
- **Entradas**: Artículo/objeto (obligatorio), lugar del hallazgo, estado (`en_custodia` / `entregado`), nombre de quien recibe (`entregado_a`).
- **Proceso**: Inserta y actualiza en `objetos_perdidos` filtrado por `idusuario`. Se mantiene sincronizado mediante Realtime + polling `15s` ante cambios o eliminaciones realizadas por el supervisor.
- **Salidas**: Tabla de objetos registrados con badges de estado.
- **Tablas / RPCs**: `objetos_perdidos` (`SELECT`, `INSERT`, `UPDATE`, Realtime + polling `15s`).
- **Requerimientos**: `RF-21`, `RNF-05`.

#### Ficha `MOD-04.06` — Control de Recepción y Entrega de Pedidos / Deliveries
- **Código / Nombre**: `MOD-04.06` — *Control de Recepción y Entrega de Pedidos / Deliveries*
- **Módulo Padre**: `MOD-04`
- **Archivo(s)**: [ControlPedidos.jsx](../src/components/vigilante/ControlPedidos.jsx)
- **Actor(es)**: Vigilante
- **Objetivo**: Registrar domicilios y encomiendas recibidas en portería y actualizar su entrega al residente.
- **Entradas**: Nombre del pedido/empresa, destinatario (residente y apto), estado (`recibido` / `entregado`), descripción opcional.
- **Proceso**: Inserta y edita registros propios en `pedidos`. Escucha cambios por Realtime + polling `15s` para reflejar eliminaciones hechas desde supervisión.
- **Salidas**: Historial ordenado por `fecha_recepcion` descendente con acciones de edición.
- **Tablas / RPCs**: `pedidos` (`SELECT`, `INSERT`, `UPDATE`, Realtime + polling `15s`).
- **Requerimientos**: `RF-22`, `RNF-05`.

#### Ficha `MOD-04.07` — Consulta de Equipos y Dotación Asignada
- **Código / Nombre**: `MOD-04.07` — *Consulta de Equipos y Dotación Asignada*
- **Módulo Padre**: `MOD-04`
- **Archivo(s)**: [MisEquipos.jsx](../src/components/vigilante/MisEquipos.jsx)
- **Actor(es)**: Vigilante
- **Objetivo**: Consultar en modo solo lectura los equipos y herramientas asignados por el supervisor al vigilante durante su servicio.
- **Entradas**: `usuario.idusuario`, botón manual `Actualizar` o refresco automático cada `15s`.
- **Proceso**: Consulta `equipos` filtrando por `idusuario` y ordenando alfabéticamente por nombre de equipo, mostrando código, estado físico con badge de color, fecha de entrega y supervisor asignador.
- **Salidas**: Tabla informativa de dotación bajo responsabilidad del vigilante.
- **Tablas / RPCs**: `equipos` (`SELECT`).
- **Requerimientos**: `RF-23`, `RNF-05`.

---

### MÓDULO PADRE `MOD-05`: Infraestructura Transversal, Datos y Legado

| Campo | Especificación |
| :--- | :--- |
| **Código** | `MOD-05` |
| **Nombre** | Infraestructura Transversal, Datos y Legado |
| **Archivos fuente** | [client.js](../src/supabase/client.js), [roles-theme.css](../src/roles-theme.css), [App.css](../src/App.css), [SupervisorPanel.css](../src/components/roles/SupervisorPanel.css), [VigilantePanel.css](../src/components/roles/VigilantePanel.css), [index.js](../index.js), [Login.jsx](../src/components/Login/Login.jsx), [VigilantePanel.jsx](../src/components/roles/VigilantePanel.jsx) |
| **Actores** | Sistema / Equipo de desarrollo |
| **Descripción** | Agrupa las capacidades transversales de conectividad a Supabase, sincronización reactiva, sistema visual por rol y artefactos heredados de versiones anteriores. |
| **Submódulos derivados** | `MOD-05.01` a `MOD-05.04` |
| **RF / RNF asociados** | `RNF-05` a `RNF-10` |

#### Ficha `MOD-05.01` — Cliente de Conexión Supabase y Configuración de Entorno
- **Código / Nombre**: `MOD-05.01` — *Cliente de Conexión Supabase y Configuración de Entorno*
- **Módulo Padre**: `MOD-05`
- **Archivo(s)**: [src/supabase/client.js](../src/supabase/client.js), [.env](../.env)
- **Actor(es)**: Sistema
- **Objetivo**: Instanciar y exportar el cliente singleton `supabase` para toda la aplicación.
- **Entradas**: Variables Vite `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
- **Proceso**: Valida existencia de variables (logueando error en consola si faltan) y ejecuta `createClient(supabaseUrl, supabaseKey)`.
- **Salidas**: Instancia compartida `supabase`.
- **Requerimientos**: `RNF-09`.

#### Ficha `MOD-05.02` — Motor de Sincronización en Tiempo Real (Realtime + Polling Fallback)
- **Código / Nombre**: `MOD-05.02` — *Motor de Sincronización en Tiempo Real (Realtime + Polling Fallback)*
- **Módulo Padre**: `MOD-05`
- **Archivo(s)**: Distribuido en `AdminPanel.jsx`, `AdminChat.jsx`, `ValidacionRegistros.jsx`, `SupervisorPanel.jsx`, `SupervisorObjetosPerdidos.jsx`, `SupervisorPedidos.jsx`, `SupervisorVehiculos.jsx`, `LibroRondas.jsx`, `ControlAccesos.jsx`, `ObjetosPerdidos.jsx`, `ControlPedidos.jsx`, `MisEquipos.jsx`
- **Actor(es)**: Sistema
- **Objetivo**: Mantener sincronizadas las vistas entre roles sin recargar la página.
- **Proceso**: Suscribe canales `supabase.channel(...)` a eventos `postgres_changes` (`*`) sin filtros restrictivos cuando se requiere capturar `DELETE`, limpiando el canal en el cleanup de `useEffect` y combinando `setInterval(..., 15000)` en módulos críticos.
- **Salidas**: Estado de interfaz actualizado automáticamente ante cambios externos.
- **Requerimientos**: `RNF-05`.

#### Ficha `MOD-05.03` — Sistema de Temas Visuales y Diseño Responsivo por Rol
- **Código / Nombre**: `MOD-05.03` — *Sistema de Temas Visuales y Diseño Responsivo por Rol*
- **Módulo Padre**: `MOD-05`
- **Archivo(s)**: [roles-theme.css](../src/roles-theme.css), [App.css](../src/App.css), [SupervisorPanel.css](../src/components/roles/SupervisorPanel.css), [VigilantePanel.css](../src/components/roles/VigilantePanel.css)
- **Actor(es)**: Sistema / Todos los roles
- **Objetivo**: Diferenciar visualmente los entornos de `vigilante` (verde azulado), `supervisor` (índigo grisáceo) y `admin` (vino/ciruela) mediante variables CSS y adaptar la maquetación en pantallas pequeñas.
- **Proceso**: Define `--acc`, `--acc-rgb`, `--acc-btn`, `--bg-0..2`, `--r-card`, `--r-nav`, overrides de Bootstrap/DataTable/SweetAlert2 en modo oscuro, y media queries responsivas (`991px` y `575px`, actualmente acotadas a `body[data-role="admin"]`).
- **Salidas**: Experiencia visual coherente por perfil operativo.
- **Requerimientos**: `RNF-06`, `RNF-07`.

#### Ficha `MOD-05.04` — Módulos Legados / Desconectados (Deuda Técnica)
- **Código / Nombre**: `MOD-05.04` — *Módulos Legados / Desconectados (Deuda Técnica)*
- **Módulo Padre**: `MOD-05`
- **Archivo(s)**: [index.js](../index.js), [Login.jsx](../src/components/Login/Login.jsx), [VigilantePanel.jsx](../src/components/roles/VigilantePanel.jsx)
- **Actor(es)**: Equipo de desarrollo / Mantenimiento
- **Objetivo**: Documentar componentes históricos no enlazados en `App.jsx` para su limpieza o eventual integración controlada.
- **Detalle por artefacto**:
  1. `index.js`: Antigua lógica DOM con `localStorage` (`usuarios_sistema`) y contraseñas en texto plano.
  2. `Login.jsx`: Componente React antiguo con ruta de importación rota (`../supabaseClient`).
  3. `VigilantePanel.jsx`: Versión anterior del panel de vigilante; contiene la única implementación existente de un chat `Vigilante ↔ Supervisor`, la cual hoy no está accesible desde el menú de `App.jsx` ni de `SupervisorPanel.jsx`.
- **Requerimientos**: Hallazgo de mantenimiento arquitectónico.
