/*
Mi panel: pasar a profesional, dejar de serlo y eliminar la cuenta.
Usa fetch (y no jQuery) a proposito: el aviso de error se muestra dentro de la pagina, en vez del alert() general.
*/
(function () {
    function mostrar(elemento, texto, esError) {
        if (!elemento) return;
        elemento.textContent = texto;
        elemento.hidden = false;
        elemento.classList.toggle("panel-mensaje-ok", !esError);
    }

    async function enviar(url, datos) {
        try {
            const r = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(datos || {}),
            });
            const json = await r.json().catch(function () { return {}; });
            return { ok: r.ok && json.error !== 1, mensaje: json.mensaje || "No se pudo completar la acción. Intentá de nuevo." };
        } catch (e) {
            return { ok: false, mensaje: "No hay conexión con el servidor. Intentá de nuevo." };
        }
    }

    // ---- Convertirse en profesional
    var formPro = document.getElementById("form-profesional");
    if (formPro) {
        formPro.addEventListener("submit", async function (ev) {
            ev.preventDefault();
            var msg = document.getElementById("msg-profesional");
            var datos = {
                contacto: formPro.contacto.value,
                direccion: formPro.direccion.value,
                descripcion: formPro.descripcion.value,
                especializaciones: Array.prototype.map.call(
                    formPro.querySelectorAll('input[name="especializaciones"]:checked'),
                    function (c) { return c.value; }
                ),
            };
            if (datos.especializaciones.length === 0) {
                return mostrar(msg, "Elegí al menos una especialización.", true);
            }
            var boton = formPro.querySelector('button[type="submit"]');
            boton.disabled = true;
            var r = await enviar("/convertirseprofesional", datos);
            if (r.ok) {
                mostrar(msg, "¡Listo! Ya ofrecés tus servicios. Te llevamos a tu perfil...", false);
                setTimeout(function () { location.href = "/perfil/" + document.body.dataset.userId; }, 1200);
            } else {
                boton.disabled = false;
                mostrar(msg, r.mensaje, true);
            }
        });
    }

    // ---- Dejar de ofrecer servicios
    var btnDejar = document.getElementById("btn-dejar");
    if (btnDejar) {
        btnDejar.addEventListener("click", async function () {
            if (!confirm("¿Dejar de ofrecer servicios? Vas a dejar de aparecer en las búsquedas. Tus reseñas y trabajos se conservan.")) return;
            var msg = document.getElementById("msg-dejar");
            btnDejar.disabled = true;
            var r = await enviar("/dejarprofesional");
            if (r.ok) {
                location.reload();
            } else {
                btnDejar.disabled = false;
                mostrar(msg, r.mensaje, true);
            }
        });
    }

    // ---- Eliminar cuenta
    var formEliminar = document.getElementById("form-eliminar");
    if (formEliminar) {
        var check = document.getElementById("eliminar-confirmo");
        var boton = document.getElementById("btn-eliminar");
        check.addEventListener("change", function () { boton.disabled = !check.checked; });

        formEliminar.addEventListener("submit", async function (ev) {
            ev.preventDefault();
            var msg = document.getElementById("msg-eliminar");
            var password = document.getElementById("eliminar-password").value;
            if (!password) return mostrar(msg, "Escribí tu contraseña para confirmar.", true);
            boton.disabled = true;
            var r = await enviar("/eliminarcuenta", { password: password });
            if (r.ok) {
                mostrar(msg, "Tu cuenta fue eliminada. Te llevamos al inicio...", false);
                setTimeout(function () { location.href = "/"; }, 1500);
            } else {
                boton.disabled = !check.checked;
                mostrar(msg, r.mensaje, true);
            }
        });
    }
})();
