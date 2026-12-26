# Cambios: pulido para celulares (fase 2a) y correcciones pendientes

## 1. Seguridad / robustez (backend)
| Archivo | Qué se cambió | Por qué |
|---|---|---|
| `Backend/Controllers/usuarios.js` → `viewsTodosLosUsuarios` | `categoria` (de `req.query`) se valida como entero y viaja como parámetro `?`. Se piden columnas explícitas y se tolera un profesional sin especializaciones. | **Segunda inyección SQL** (`/oficios/0?categoria=...`) que no se había detectado en la fase 1. Sin especializaciones la página se colgaba. |
| `Backend/Controllers/usuarios.js` → `viewUsuariosEspecialistas` | Columnas explícitas, orden estable, devuelve `[]` si hay error. | Evita `SELECT *` (filtraba datos sensibles) y que la home se rompa ante un error de base. |
| `Backend/Controllers/especializaciones.js` | Manejo de errores y categorías vacías filtradas. | La vista no debe caerse si una consulta falla. |

## 2. Responsive (celulares, ≤ 768 px; el menú ≤ 828 px)
Los estilos móviles se agregaron **al final** de cada CSS, dentro de `@media`, para no tocar el diseño de escritorio. `header.css` se carga después del CSS de cada página, por eso allí se reemplazó el bloque móvil existente.

- **Header (`header.ejs`, `header.css`)**: menú hamburguesa con Inicio/Oficios/Destacarse y botones Acceder/Registrarse a ancho completo (targets táctiles ≥ 44 px). Con sesión iniciada: logo + avatar arriba y los links como pestañas. *Por qué*: antes eran links diminutos apretados y el botón se partía en dos líneas.
- **Buscador**: altura 46 px y fuente 16 px (evita el zoom automático de iOS).
- **Inicio (`index.css`, `index.ejs`)**: títulos y botón adaptados, tarjetas con altura automática (antes 350 px fijos con espacio vacío), anchos fijos (`399px`, `71px`) eliminados, que causaban **scroll horizontal**. El carrusel usa `breakpoints`: 1,15 tarjetas visibles en celular, 3 en escritorio; el ancho forzado de 300 px queda solo para escritorio.
- **Oficios (`oficios.ejs`, `oficios.css`)**: el filtro es un botón plegable "Filtrar por oficio" con contador de filtros activos; los profesionales aparecen **antes** que el banner promocional; tarjetas con imagen centrada y botones a ancho completo; "NO HAY MÁS USUARIOS" más discreto.
- **Perfil, Destacarse, Registro, Footer, Banner**: portada/avatar proporcionados, especialidades junto al avatar, títulos de secciones legibles, formularios con campos de 48 px, footer sin altura fija (cortaba el texto).

## 3. Cómo se verificó
- Capturas a 360, 390 y 768 px de todas las páginas: **sin scroll horizontal** (antes la home tenía 411 px en una pantalla de 390).
- 30 pruebas de seguridad de la fase 1 siguen pasando y se agregó una para `categoria="1' OR '1'='1"` (no llega al SQL).
- Limitación: el carrusel (Swiper) y los íconos (Font Awesome) no se pudieron cargar en el entorno de pruebas; conviene mirarlos en un celular real.
