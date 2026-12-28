# Contactar a un profesional siendo visitante

## Problema
En el perfil de un profesional, un visitante sin sesión veía los botones de WhatsApp y email, pero al tocarlos **no pasaba nada** (el aviso solo saltaba si se tocaba un elemento invisible). Parecía una página rota.

## Solución
- **Los botones ahora son links** ("Contactar por WhatsApp" / "Contactar por email") que llevan a `/iniciarSesion?motivo=contactar&volver=/perfil/ID`. Debajo hay un texto: "Para contactar con este profesional necesitás una cuenta. Iniciá sesión o registrate gratis".
- La página de **login y la de registro** muestran el aviso: *"Para contactar con un profesional necesitás una cuenta. Iniciá sesión o registrate (es gratis) y volvés directo al perfil."*
- **Al terminar el login o el registro se vuelve al perfil** desde donde se vino (también si en el registro se elige "omitir" la carga de fotos). Se guarda en `sessionStorage` (dura lo que dure la pestaña).
- **Seguridad (redirección abierta):** solo se aceptan destinos internos que empiecen con `/`. Valores como `//sitio-malo.com`, `https://...`, `/\sitio` o `javascript:` se descartan y se va al inicio. Si no, alguien podría mandar un link de login legítimo que, al iniciar sesión, lleve a un sitio falso.

## Corrección de paso
- Con sesión iniciada, el perfil tenía **dos manejadores** del botón de WhatsApp (uno agregado en la fase 3 y el original) que podían abrir el chat dos veces. Quedó uno solo, que además agrega el prefijo `549` a los números argentinos de 10 dígitos.

## Archivos
`Frontend/views/pages/perfil.ejs`, `iniciarSesion.ejs`, `registro.ejs`, `registro2.ejs`, `Frontend/js/funciones_usuarios.js`, `Frontend/css/perfil.css`, `Frontend/css/registro.css`.

## Verificación
Prueba en navegador automatizado: botones con el destino correcto, aviso visible, vuelta al perfil tras iniciar sesión, WhatsApp abre una sola ventana con `https://wa.me/549...`, y los 4 destinos maliciosos se descartan. Capturas en celular.

---

# Anexo: las especializaciones del perfil ahora filtran la búsqueda
- **Problema:** en el perfil de un profesional, tocar su oficio (por ejemplo "Gasista") abría una pestaña nueva con un 404, porque el link era `href="oficios"` (relativo: apuntaba a `/perfil/oficios`).
- **Ahora:** el link va a `/oficios/0?especializacion=ID` en la misma pestaña. La página de Oficios tilda ese oficio, despliega su categoría (y el panel de filtros en el celular) y muestra solo los profesionales de ese oficio.
- **Seguridad:** el parámetro solo se acepta si es un número entero (`/^\d{1,9}$/`); `abc`, `-3`, `4;DROP` o un id inexistente se ignoran y se muestra el listado normal. Además, la búsqueda sigue usando parámetros `?` en el servidor.
- Archivos: `Frontend/views/pages/perfil.ejs`, `Frontend/views/pages/oficios.ejs`.
