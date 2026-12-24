# Fase 1 – Seguridad y datos

Este documento explica **qué se cambió y por qué**. Más adelante se integra al README.
Incluye también los cambios de la primera entrega (hash de contraseñas, subidas, `.gitignore`, secreto de sesión).

## Cómo aplicar

1. Descomprimir el zip sobre la raíz del proyecto (acepta sobrescribir).
2. Tener MySQL encendido con la base `conectaoficios` importada.
3. `npm start` (equivale a `node index.js`). Al arrancar, la app prepara la base sola (ver punto 4).
4. Probar: registro, login, búsqueda en `/oficios`, contactar por WhatsApp, dejar una reseña y entrar al panel `/admin`.

---

## 1. Inyección SQL en la búsqueda de profesionales

- **Antes:** `getEspecialistasElegidos` pegaba dentro del SQL el texto `ids_especializaciones` que mandaba el navegador.
  Alguien podía enviar `(1) OR 1=1; ...` y alterar la consulta.
- **Ahora:** se extraen solo los números (`listaEnteros`) y se pasan como parámetro (`IN (?)`). El número de página también se valida.
- **Por qué:** nunca se debe concatenar texto del usuario en una consulta. Los parámetros `?` hacen que la base lo trate siempre como dato y no como código.

## 2. La búsqueda enviaba contraseñas y tokens

- **Antes:** `SELECT U.*` devolvía al navegador el hash de la contraseña y el token de sesión de cada profesional. También devolvía el objeto completo del usuario en `logeado`.
- **Ahora:** se piden solo las columnas necesarias y `logeado` es `true/false`. El teléfono (`contacto`) solo se envía si hay sesión iniciada.
- **Por qué:** lo que llega al navegador lo puede leer cualquiera (pestaña Network). Ocultarlo en pantalla no alcanza.

## 3. XSS (código inyectado en textos)

- **Antes:** las tarjetas de profesionales se armaban con plantillas de texto sin escapar. Una descripción como `<img src=x onerror=...>` se ejecutaba en el navegador de quien viera la tarjeta.
- **Ahora:** función `esc()` en `funciones_usuarios.js` convierte `< > & " '` en texto inofensivo. Se aplica a nombre, apellido, descripción, dirección, contacto, especialidades, ids y rutas de imagen. También se arregló un `<img>` que estaba sin cerrar.
- **Por qué:** los datos de la base son escritos por usuarios, así que hay que tratarlos como no confiables al mostrarlos. Las vistas `.ejs` ya escapaban (`<%= %>`); el problema estaba solo en el JavaScript del front.

## 4. Administrador guardado en la base (`es_admin`)

- **Antes:** era admin cualquier usuario con `id <= 5`.
- **Ahora:** columna `usuarios.es_admin`. `Backend/Database/esquema.js` la crea al arrancar y marca como admin, **una sola vez**, a los ids 1 a 5 para no cambiar quién entra hoy.
  Para elegir admins a mano: `UPDATE usuarios SET es_admin = 1 WHERE id = X;`
- **Por qué:** los permisos deben ser datos explícitos y auditables, no una regla escondida en el código. Si la columna no existe, nadie es admin (falla "cerrado").
- El panel de admin ya no muestra ni consulta las columnas de contraseña y token.

## 5. Reseñas: se podían publicar sin permiso

- **Antes:** `/agregoresenia` y `/habilitoresenia` no verificaban la sesión. El requisito "haberse contactado con el profesional" se controlaba solo en pantalla, así que cualquiera podía publicar reseñas con una petición manual.
- **Ahora:** exigen sesión válida; la puntuación debe ser un entero de 1 a 5; solo puede reseñar quien tenga la reseña habilitada; no se puede reseñarse a uno mismo; **una reseña por persona y profesional** (esto es una regla nueva).
- La columna `reseñas.descripcion` era numérica (`int`) y no podía guardar texto: pasa a `TEXT` (migración automática).
- **Por qué:** la validación real siempre va en el servidor. La del navegador es solo comodidad.

## 6. Datos que mandaba el navegador y no debían confiarse

- `AsignoEspecializacion` aceptaba un `id_usuario` enviado por el navegador (se podían cambiar las especialidades de otra cuenta). Ahora el usuario sale **siempre de la sesión**. Además solo inserta especializaciones que existen y que no estaban ya.
- `EditoPerfil` ahora exige sesión válida y valida tipos y largos. `especialista` solo acepta 0 o 1.
- Las rutas de subida de fotos exigen sesión **antes** de recibir el archivo (middleware `requiereLogin`).
- **Registro:** valida email con formato, contraseña de mínimo 8 caracteres y largos máximos. Los usuarios que ya existen con contraseñas más cortas pueden seguir entrando.

## 7. Sesión, red y robustez

| Cambio | Por qué |
|---|---|
| Límite de 10 intentos de login cada 15 min por IP (y 10 registros por hora) | Frena la prueba masiva de contraseñas y las cuentas falsas |
| Cookie de sesión `HttpOnly`, `SameSite=Lax`, 7 días (antes ~104), `secure` en producción | El JavaScript no puede robarla, no viaja en pedidos de otros sitios y vence antes |
| Rechazo de POST con `Origin` de otro sitio (CSRF) | Evita que una página ajena haga acciones con tu sesión abierta |
| Cabeceras `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` | Defensas básicas del navegador (anti-clickjacking, anti-"sniffing") |
| Se quitó `cors()` | La página y la API salen del mismo servidor, no hace falta abrirla a otros sitios |
| Límite de 100 KB en cuerpos JSON/formularios | Evita pedidos enormes |
| `saveUninitialized: false` | No se crea una sesión por cada visitante anónimo |
| Pool de conexiones MySQL | Con una sola conexión, si MySQL la cerraba la página quedaba rota hasta reiniciar |
| `UsuarioLogeado` ya no se cae ante un error de base | Usaba una variable `res` inexistente y tiraba el servidor |
| `URL_BASE = "/"` en el front | Estaba fijo en `localhost:3000` y fallaba al abrir por otra dirección |
| Avisador global de errores AJAX | Los errores 401/400/429 del servidor ahora se muestran al usuario |

## Lo que sigue igual (a propósito)

- Los hashes MD5 viejos se migran solos a `scrypt` cuando el usuario inicia sesión (primera entrega).
- `conectaoficios.sql` no se tocó: las migraciones se aplican al arrancar.

## Cómo se probó

Con una base **simulada** (no había MySQL disponible) se probaron 30 casos: ataques de inyección SQL, XSS en las tarjetas (también contra el código original, donde el ataque sí funcionaba), reseñas sin sesión o sin permiso, cambio de `id_usuario`, CSRF, límite de intentos, cookie y cabeceras, y admin por `es_admin`.
**Falta probar con MySQL real:** `esquema.js` (las migraciones) y el flujo completo en el navegador.
