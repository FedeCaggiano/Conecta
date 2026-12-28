# Fase 3: filtros, estrellas visibles y WhatsApp en el perfil

## 1. Filtros de búsqueda (oficios)
- **Qué hay ahora:** además de tildar oficios, se puede filtrar por **zona/dirección** (texto) y por **puntuación mínima** (3, 4 o 5). Los tres filtros se combinan. Aparece "Limpiar filtros" cuando hay alguno activo, y en el celular el botón plegable muestra cuántos filtros hay.
- **Archivos:** `Frontend/views/pages/oficios.ejs` (controles y lógica), `Frontend/js/funciones_usuarios.js` (envía los filtros), `Backend/Controllers/usuarios.js` (`getEspecialistasElegidos`), `Frontend/css/oficios.css`.
- **Por qué así:**
  - La **zona** se busca dentro de la columna `direccion` con `LIKE`. Es texto libre en tu base, así que no hay una tabla de barrios; es la opción más simple y funciona hoy. Los caracteres `%` y `_` que escriba el usuario se *escapan*, para que se busquen como texto y no como comodines.
  - Todo valor que llega del navegador viaja como **parámetro `?`** y se valida (zona: máx. 60 caracteres; puntuación: entero de 1 a 5). Nada se pega dentro del SQL, así que no hay inyección.
  - La zona espera 400 ms después de dejar de escribir antes de buscar, para no hacer una consulta por cada letra.
  - Al cambiar un filtro se vuelve a la **página 1** (antes podía quedar en una página vacía).
  - Se arregló un bug: si no había **ningún resultado**, la paginación se mostraba mal. Ahora aparece "No encontramos profesionales con esos filtros".

## 2. Estrellas visibles
- **Qué hay ahora:** cada tarjeta (inicio y oficios) y el perfil muestran `★★★★½ 4,5 (2 reseñas)` o "Sin reseñas todavía".
- **Cómo se calcula:** la misma consulta de búsqueda hace un `LEFT JOIN` con un `AVG(puntuacion)` y `COUNT(*)` de la tabla `reseñas` agrupado por profesional. Así es **una sola consulta** para toda la página y no una por profesional. `LEFT JOIN` es lo que permite listar también a los que aún no tienen reseñas.
- **Medias estrellas:** se dibujan con texto (`★`) y un degradado CSS controlado por una variable (`--p`), sin depender de Font Awesome. El valor se fuerza a un número de 0 a 5 antes de usarlo en el HTML.
- **Archivos:** `Backend/Controllers/usuarios.js`, `Frontend/js/funciones_usuarios.js` (`htmlEstrellas`), `index.ejs`, `perfil.ejs`, `Frontend/css/header.css` (estilos compartidos).
- Se usa el símbolo `★` y no el ícono de estrella porque el ícono ya significa "profesional destacado".

## 3. WhatsApp en el perfil
- **Antes:** en el perfil el botón de WhatsApp solo mostraba el número, no hacía nada. Lo mismo en las tarjetas de la home.
- **Ahora:** al tocarlo se abre el chat de WhatsApp y se habilita la reseña del cliente hacia ese profesional (igual que en las tarjetas de Oficios). Solo lo ven los usuarios con sesión iniciada.
- **Número:** si tiene 10 dígitos (formato argentino sin código de país) se le antepone `549`, que es lo que exige `wa.me`; se quitan ceros iniciales y símbolos.

## 4. Cómo se verificó
- 16 pruebas automáticas con base simulada: filtros individuales y combinados, promedio como número, `null` sin reseñas, inyección en zona/puntuación sin llegar al SQL, escape de `%`, límite de 60 caracteres, y que la consulta no pida password/token/email. Más las 30 pruebas de seguridad anteriores.
- Capturas en celular (390 px) y escritorio (1280 px).
- **No probado con MySQL real**: conviene probar el `LEFT JOIN`/`AVG` con tu base.
