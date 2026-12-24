import { UsuarioLogeado } from '../Controllers/usuarios.js';

//Cabeceras HTTP que le piden al navegador ser mas estricto (equivalente simple a lo que hace "helmet")
export function cabecerasSeguras(req, res, next)
{
    //Evita que el navegador "adivine" el tipo de un archivo (por ejemplo, ejecutar como script algo subido como imagen)
    res.set('X-Content-Type-Options', 'nosniff');
    //Evita que otro sitio muestre esta pagina dentro de un iframe (clickjacking)
    res.set('X-Frame-Options', 'SAMEORIGIN');
    //No manda la URL completa a otros sitios cuando se hace click en un enlace externo
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
}

/*Defensa contra CSRF (que otra pagina haga que tu navegador mande un POST a esta app con tu sesion abierta).
Los navegadores mandan la cabecera "Origin" en los POST: si viene y no coincide con el host de esta app, se rechaza.
Se suma a la cookie SameSite=Lax (ver app.js). Si no hay cabecera Origin (curl, pruebas) se deja pasar.*/
export function soloMismoOrigen(req, res, next)
{
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

    const origen = req.get('origin');
    if (origen)
    {
        let hostOrigen = null;
        try { hostOrigen = new URL(origen).host; } catch { /* origen invalido */ }
        if (hostOrigen !== req.get('host'))
        {
            return res.status(403).json({ "error": 1, "mensaje": "Pedido rechazado: origen no permitido" });
        }
    }
    next();
}

/*Limita cuantas veces una misma IP puede llamar a una ruta en una ventana de tiempo (frena la fuerza bruta).
Esta en memoria: sirve para un solo servidor, que es el caso de este proyecto.*/
export function limitarIntentos({ ventanaMs = 15 * 60 * 1000, max = 10, mensaje = 'Demasiados intentos. Probá de nuevo en unos minutos.' } = {})
{
    const registros = new Map();

    //Limpieza periodica para que el Map no crezca para siempre (unref: no impide que el proceso termine)
    const limpieza = setInterval(() =>
    {
        const ahora = Date.now();
        for (const [clave, r] of registros) if (r.reinicio <= ahora) registros.delete(clave);
    }, ventanaMs);
    if (limpieza.unref) limpieza.unref();

    return function (req, res, next)
    {
        const ahora = Date.now();
        const clave = req.ip || 'sin-ip';
        let r = registros.get(clave);

        if (!r || r.reinicio <= ahora)
        {
            r = { cantidad: 0, reinicio: ahora + ventanaMs };
            registros.set(clave, r);
        }

        r.cantidad++;
        if (r.cantidad > max)
        {
            res.set('Retry-After', String(Math.ceil((r.reinicio - ahora) / 1000)));
            return res.status(429).json({ "error": 1, "mensaje": mensaje });
        }
        next();
    };
}

/*Exige que haya un usuario con sesion valida (id + token que coincide con el de la base).
Deja al usuario en req.usuario. Se pone ANTES de multer para que un visitante sin sesion no pueda subir archivos.
Asi el "quien es" sale SIEMPRE de la sesion del servidor y nunca de lo que mande el navegador.*/
export async function requiereLogin(req, res, next)
{
    try
    {
        const usuario = await UsuarioLogeado(req.session.idUsuario || 0, req.session.token || 0);
        if (!usuario)
        {
            return res.status(401).json({ "error": 1, "mensaje": "Debes iniciar sesión para hacer esto" });
        }
        req.usuario = usuario;
        next();
    } catch (error)
    {
        console.error(error);
        res.status(500).json({ "error": 1, "mensaje": "Error al validar la sesión" });
    }
}
