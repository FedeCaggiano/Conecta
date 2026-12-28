# Cuentas: cliente vs. profesional, "Mi panel" y eliminar cuenta

## Qué problema había
- Un usuario común (cliente) tenía un perfil "roto": mostraba Reseñas, Proyectos/Trabajos y herramientas que solo tienen sentido para un profesional.
- Para pasar de cliente a profesional había que tildar una casilla escondida en el formulario de edición, y se podía quedar como profesional **sin especializaciones** (invisible en las búsquedas) o sin teléfono.
- No existía forma de eliminar la cuenta.

## 1. El perfil se adapta al rol
- **Archivos:** `Frontend/views/pages/perfil.ejs`, `Frontend/css/perfil.css`.
- **Cliente:** ve solo su foto, nombre, etiqueta "Cliente", su email y una tarjeta "¿Querés ofrecer tus servicios?". Sin Reseñas, Proyectos, especializaciones ni WhatsApp.
- **Profesional:** perfil completo, como antes.
- **Privacidad:** el perfil de un cliente **solo lo ve su dueño** (o un administrador). Para los demás da 404. Un perfil público de cliente no aporta nada y expone datos personales (por ejemplo el email).

## 2. Mi panel (`/panel`)
- **Archivos:** `Frontend/views/pages/panel.ejs`, `Frontend/css/panel.css`, `Frontend/js/panel.js`, `Backend/Routes/views.js`. Se agregó el link "Mi panel" en el menú del usuario (`headerParaUsuario.ejs`, `headerParaAdmin.ejs`).
- Muestra los datos de la cuenta y el tipo (Cliente/Profesional) y concentra las acciones de cuenta. Solo se entra con sesión iniciada; si no, redirige al login. A la página solo se le pasan los datos necesarios (nunca contraseña ni token).
- Los avisos de error/éxito aparecen **dentro de la página** (no con `alert()`).

## 3. Convertirse en profesional (sin crear otro usuario)
- **Endpoint:** `POST /convertirseprofesional` (`ConvertirseEnProfesional` en `Backend/Controllers/usuarios.js`).
- Pide teléfono (8 a 15 números, porque se usa para abrir WhatsApp), dirección/zona, descripción (mínimo 10 caracteres) y **al menos una especialización**.
- Las especializaciones se comprueban contra la base: solo se aceptan las que existen.
- **Transacción** (`Backend/Utils/transaccion.js`): actualizar el usuario y cargar sus especializaciones es "todo o nada". Si falla el segundo paso, se deshace el primero y nadie queda como profesional "a medias".
- **Por qué es seguro:** el id del usuario sale siempre de la sesión validada, no de lo que mande el navegador.

## 4. Dejar de ofrecer servicios
- **Endpoint:** `POST /dejarprofesional`. El usuario vuelve a ser cliente y deja de aparecer en las búsquedas. **Se conservan sus reseñas y trabajos** por si vuelve; solo se quitan las especializaciones.

## 5. Eliminar la cuenta
- **Endpoint:** `POST /eliminarcuenta` (`EliminarCuenta`).
- **Pide la contraseña**: evita que alguien con la sesión abierta en una computadora prestada borre la cuenta. Además hay que tildar "entiendo que no se puede deshacer".
- Borra en una **transacción**: especializaciones, trabajos, reseñas (hechas y recibidas), habilitaciones de reseña y el usuario. Si algo falla, no se borra nada.
- Después borra sus **fotos** del disco, salvo las imágenes por defecto y las que usara otra cuenta, y solo dentro de la carpeta `uploads`.
- Cierra la sesión.
- Las cuentas de **administrador no se pueden eliminar** desde acá (evita dejar el sitio sin administrador por un descuido).
- Límite de 10 intentos cada 15 minutos por IP, porque verifica una contraseña.

## 6. Refuerzos relacionados
- `editoperfil` **ya no cambia el rol**: antes aceptaba un valor `especialista` enviado por el navegador. El checkbox del perfil quedó oculto.
- `asignoespecializacion` y `agregoproyecto` ahora **exigen ser profesional** (y `agregoproyecto` valida la sesión, el título y el largo; si se rechaza, borra la foto ya subida).
- `getUsuario` pide columnas explícitas (antes `SELECT *` mandaba la contraseña y el token hasta la vista del perfil) y ya no se cae ante un error de base.
- En el perfil, "dueño" cuenta solo si la sesión fue **validada** contra la base.
- **Página 404 propia** para direcciones inexistentes (antes se veía "Cannot GET ...").
- `script.js` ya no da error en las páginas que no tienen el checkbox de "ofrecer servicios".

## 7. Cómo se verificó
- 45 pruebas automáticas con una base simulada con estado y transacciones reales (rollback incluido): conversión (datos inválidos, rollback, éxito), dejar de ser profesional, el rol no cambia por `editoperfil`, perfil privado (visitante, otro usuario, dueño, admin), 404, panel, eliminación (sin sesión, sin contraseña, contraseña incorrecta, admin, rollback, éxito, borrado de fotos propias y no de las compartidas, sesión cerrada) y límite de intentos. Más las 30 pruebas de seguridad de la fase 1 y 16 de la fase 3.
- Capturas en celular (390 px) y escritorio (1280 px), sin desbordes.
- **No probado con MySQL real**: conviene probar convertir, dejar y eliminar con una cuenta de prueba.
