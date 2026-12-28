import {connection} from '../Database/connection.js';
import { hashearPassword, verificarPassword, generarToken } from '../Utils/seguridad.js';
import { entero, listaEnteros, texto, emailValido, passwordValida, PASSWORD_MINIMO } from '../Utils/validar.js';
import moment from 'moment';
import fs from 'fs';
import path from 'path';
import { enTransaccion } from '../Utils/transaccion.js';

export const getUsuarios = async (req, res) =>
{
    //Esta ruta es publica: no se devuelven la contraseña ni el token de los usuarios
    connection.query(
        'SELECT id, email, nombre, apellido, contacto, descripcion, destacado, especialista, direccion, path, path_portada FROM usuarios',
        function (err, results) {
            if (err) 
            {
                console.error(err);
                res.status(500).json({ error: 'Error al obtener los datos' });
            } else 
            {
                res.json(results);
            }
        }
    );
};

//Funcion distinta para ver los usuarios con templates
export const viewUsuariosEspecialistas = (pagina) =>
{
    var offset = pagina * 10;
    //Promesa para asegurarme de tener los datos antes de enviarlos
    return new Promise (function(resolve)
    {
        connection.query(
            `SELECT U.id, U.nombre, U.apellido, U.contacto, U.descripcion, U.destacado, U.especialista, U.direccion, U.path,
                    ROUND(R.promedio, 1) AS promedio, COALESCE(R.cantidad, 0) AS cantidad_resenias
             FROM usuarios U
             LEFT JOIN (SELECT id_reseñado, AVG(puntuacion) AS promedio, COUNT(*) AS cantidad FROM reseñas GROUP BY id_reseñado) R
                    ON R.id_reseñado = U.id
             WHERE U.especialista = 1 ORDER BY U.destacado DESC, U.id ASC LIMIT 10 OFFSET ?`,
            [offset],
            function (err, results) {
                if (err) console.error(err);
                resolve(results || []);
            }
        );
    });
}

export const viewProyectos = (id_perfil) =>
{
    //Promesa para asegurarme de tener los datos antes de enviarlos
    return new Promise (function(resolve)
    {
        connection.query(
            'SELECT * FROM proyectos WHERE id_usuario = ?',
            [id_perfil],
            function (err, results) {
                resolve(results);
            }
        );
    });
}

export const viewReseñasPerfil = (id_perfil) =>
{
    //Promesa para asegurarme de tener los datos antes de enviarlos
    return new Promise (function(resolve)
    {
        var sql = "";
        sql += "SELECT r.id, r.id_reseñador, u.nombre, u.apellido, r.fecha, r.puntuacion, r.descripcion "
        sql += "FROM reseñas r "
        sql += "INNER JOIN usuarios u ON r.id_reseñador = u.id " 
        sql += "WHERE r.id_reseñado = ? "
        
        connection.query(
            sql,
            [id_perfil],
            function (err, results) {
                var salida = new Array();
                for (var i = 0 ; i < results.length; i++){
                    results[i].fecha = moment(results[i].fecha).format("DD/MM/YYYY")
                    salida.push(results[i]);
                }
                resolve(salida);
            }
        );
    });
}

export const getReseñaHabilitada = (id_usuario, id_perfil) =>
{
    return new Promise (function(resolve)
    {
        connection.query(
            'SELECT * FROM reseña_habilitada WHERE id_reseñador = ? AND id_reseñado = ?',
            [id_usuario, id_perfil],
            function(err, results)
            {
                if (results[0] === undefined)
                {
                    resolve(false)
                } else
                {
                    resolve(id_usuario);
                }
            }
        )
    });
}

export const UsuarioLogeandose = async (req, res) => 
{
    //Obtengo los datos ingresados por el usuario
    let {email , password} = req.body;

    //Si el espacio de email estaba vacio
    if(email == "")
    {
        res.json({
            "error": 1,
            "mensaje": "El email esta vacio",
        });
        return false;
    };
    //Si el espacio de contraseña estaba vacio
    if(password == "")
    {
        res.json({
            "error": 1,
            "mensaje": "La contraseña esta vacia",
        });
        return false;
    };

    //Busco el usuario solo por email: la contraseña se compara aparte con el hash guardado
    connection.query(
        'SELECT * FROM usuarios WHERE email = ?',
        [email],

        async function (err, results)
        {
            if (err)
            {
                console.error(err);
                res.status(500).json({ error: 'Error al obtener los datos' });
                return;
            }

            const mensajeIncorrecto = {
                "error": 1,
                "mensaje": "La contraseña o el email son incorrectos"
            };

            //Si no encuentra ningun usuario con ese email
            if(results[0] === undefined)
            {
                res.json(mensajeIncorrecto);
                return;
            }

            var usuario = results[0];

            try
            {
                const verificacion = await verificarPassword(password, usuario.password);

                //Si la contraseña no coincide
                if(!verificacion.valida)
                {
                    res.json(mensajeIncorrecto);
                    return;
                }

                //Si la contraseña era un MD5 viejo, la reemplazo por un hash seguro ahora que tengo la contraseña en texto
                if(verificacion.necesitaActualizar)
                {
                    const hashNuevo = await hashearPassword(password);
                    connection.query('UPDATE usuarios SET password = ? WHERE id = ?',
                    [hashNuevo, usuario.id]);
                }

                //Creo un token para este usuario
                var token = await CrearToken();

                //Agrego este nuevo token a la columna de su usuario correspondiente
                connection.query('UPDATE usuarios SET token = ? WHERE id = ?' ,
                [token , usuario.id])

                //Guardo los datos clave para validar en session de express
                req.session.idUsuario = usuario.id;
                req.session.token = token;

                //No devuelvo el hash de la contraseña al navegador
                delete usuario.password;

                res.json({
                    "error": 0,
                    "usuario": usuario,
                    "token": token,
                });
            } catch (error)
            {
                console.error(error);
                res.status(500).json({ error: 'Error al iniciar sesion' });
            }
        }
    );
};

export const getUsuario = (id) =>
{
    return new Promise (function(resolve)
    {
        //Columnas explicitas: antes era "SELECT *" y la contraseña y el token viajaban hasta la vista del perfil
        connection.query(
            'SELECT id, email, nombre, apellido, contacto, descripcion, destacado, especialista, direccion, path, path_portada FROM usuarios WHERE id = ?',
            [id],
            function (err, results) 
            {
                if (err) 
                {
                    //Antes aca se usaba "res", que no existe en esta funcion, y el servidor se caia
                    console.error(err);
                    resolve(false);
                } else 
                {
                    resolve(results[0] === undefined ? false : results[0]);
                }
            }
        );
    });
}

export const UsuarioValidado = async (req, res) => 
{
    //Obtengo los datos almacenados en la SesionStorage
    const {token, id} = req.body;

    //Realizo una consulta para buscar si este token existe en algun usuario
    connection.query(
        'SELECT * FROM usuarios WHERE token = ? AND id = ?',
        [token, id],

        function (err, results) 
        {
            if (err) 
            {
                console.error(err);
                res.status(500).json({ error: 'Error al obtener los datos' });
            } else 
            {
                //Si no encuentro ningun usuario con el token de la SesionStorage
                if(results[0] === undefined)
                {
                    res.json({
                        "error": 1,
                        "mensaje": "Ocurrio un error en la validacion",
                    })
                } else  //Si encuentro un usuario con el mismo token que el de la SesionStorage
                {
                    res.json({
                        "error": 0,
                    })
                }
            }
        }
    );
};

export const UsuarioLogeado = (id, token) =>
{
    //Creo promesa para comprobar que el usuario este logeado
    return new Promise (function(resolve)
    {
        //Una sesion sin token nunca es valida (evita comparar el token de la base con 0 o NULL)
        if (!id || !token || typeof token !== 'string')
        {
            resolve(false);
            return;
        }

        //Compruebo el id y token del session de express con la base de datos
        connection.query(
            'SELECT * FROM usuarios WHERE id = ? AND token = ?',
            [id, token],
            function (err, results) 
            {
                if (err) 
                {
                    //Antes aca se usaba una variable "res" que no existe en esta funcion y el servidor se caia
                    console.error(err);
                    resolve(false);
                } else 
                {
                    resolve(results[0] === undefined ? false : results[0]);
                }
            }
        );
    });
}

export const AdminLogeado = async (id, token) =>
{
    //Primero tiene que ser un usuario con sesion valida
    const usuario = await UsuarioLogeado(id, token);

    /*Es administrador solo si la base lo dice (columna es_admin).
    Antes se decidia con "id <= 5" en el codigo, y quedaba abierto a cualquier cuenta con id bajo.
    Si la columna no existe todavia, es_admin es undefined y nadie es admin (falla "cerrado").*/
    if (!usuario || usuario.es_admin != 1)
    {
        return false;
    }
    return usuario;
}

export const CerrarSesion = async (req, res) => 
{
    req.session.idUsuario = 0;
    req.session.token = 0;
    res.json({
        "mensaje": "Sesion cerrada",
    });
};

export const RegistroUsuario = async (req, res) => 
{
    //Obtengo los datos ingresados por el usuario
    let {nombre, apellido, contacto, email, password, direccion, descripcion} = req.body;
    const perfil_sin_foto = '/Frontend/uploads/usuario-sin-foto.png';
    const portada_sin_foto = '/Frontend/uploads/portada-sin-foto.png';

    //Solo se aceptan 0 o 1 (si mandan otra cosa, es cliente comun)
    const especialista = String(req.body.especialista) === '1' ? 1 : 0;

    //Valido en el servidor todo lo que llega del navegador: los controles de la pantalla se pueden saltear
    nombre = texto(nombre, { min: 1, max: 100 });
    apellido = texto(apellido, { min: 1, max: 255 });
    email = texto(email, { min: 1, max: 255 });
    contacto = texto(contacto ?? '', { max: 100 });
    direccion = texto(direccion ?? '', { max: 255 });
    descripcion = texto(descripcion ?? '', { max: 2000 });

    const error = (mensaje) => res.json({ "error": 1, "mensaje": mensaje });

    if (email === null) return error("El email esta vacio");
    if (!emailValido(email)) return error("El email no tiene un formato válido");
    if (!passwordValida(password)) return error(`La contraseña debe tener al menos ${PASSWORD_MINIMO} caracteres`);
    if (nombre === null) return error("El nombre esta vacio o es demasiado largo");
    if (apellido === null) return error("El apellido esta vacio o es demasiado largo");
    if (contacto === null) return error("El contacto es demasiado largo");
    if (direccion === null) return error("La direccion es demasiado larga");
    if (descripcion === null) return error("La descripcion es demasiado larga (maximo 2000 caracteres)");
    //Si quiere ser especialista, el contacto y la direccion son obligatorios
    if (especialista === 1 && contacto === "") return error("El contacto esta vacio");
    if (especialista === 1 && direccion === "") return error("El direccion esta vacio");

    //Llamo a una funcion que verifica que el email no este registrado en mi base de datos
    const EmailValidado = ComprueboEmailExistente(email);
    
    //Continuo la ejecucion cuando la funcion que verifica email repetido termine con then
    EmailValidado.then(async function(r)
    {
        //Si esta registrado previamente
        if(r == 1)
        {
            res.json({
                "error": 1,
                "mensaje": "El email ya esta registrado",
            });
        } else //No estaba registrado
        {
            //Transformo su contraseña en un hash seguro (con salt) antes de guardarla
            password = await hashearPassword(password);

            //Creo la consulta para agregar el nuevo usuario con los datos clave
            connection.query(
                'INSERT usuarios (email, password, nombre, apellido, contacto, especialista, direccion, descripcion, path, path_portada) VALUES (?,?,?,?,?,?,?,?,?,?)',
                [email, password, nombre, apellido, contacto, especialista, direccion, descripcion, perfil_sin_foto, portada_sin_foto],
        
                function (err, results) 
                {
                    if (err) 
                    {
                        console.error(err);
                        res.status(500).json({ error: 'Error al obtener los datos' });
                    } else 
                    {
                        connection.query(
                        'SELECT * FROM usuarios WHERE email = ?',
                        [email],
                        function(err, usuario_registrado)
                        {
                            //Guardo los datos clave para validar en session de express
                            req.session.idUsuario = usuario_registrado[0].id;
    
                            //Devuelvo que NO hay error
                            res.json({
                                "error": 0,
                            })
                        })
                    }
                }
            );
        }
    })
};

export const AsignoEspecializacion = async (req, res) =>
{
    try
    {
        /*El usuario sale SIEMPRE de la sesion del servidor.
        Antes se aceptaba un "id_usuario" enviado por el navegador, y cualquiera podia agregarle
        especializaciones a otra cuenta con solo cambiar ese numero.*/
        const usuario = await UsuarioLogeado(req.session.idUsuario || 0, req.session.token || 0);
        if (!usuario)
        {
            return res.status(401).json({ "error": 1, "mensaje": "Debes iniciar sesión para hacer esto" });
        }

        //Solo los profesionales tienen especializaciones (un cliente pasa a profesional desde "Mi panel")
        if (Number(usuario.especialista) !== 1)
        {
            return res.status(403).json({ "error": 1, "mensaje": "Tu cuenta no ofrece servicios" });
        }

        //El navegador manda ids separados por coma ("1,4,7"): me quedo solo con numeros
        const ids = listaEnteros(req.body.id_especializacion);
        if (ids.length === 0)
        {
            return res.json({ "error": 1, "mensaje": "No se selecciono especializacion" });
        }

        //Inserto solo las que existen en la tabla de especializaciones y las que el usuario todavia no tenia
        await connection.promise().query(
            `INSERT INTO especializacion_usuario (id_usuario, id_especializacion)
             SELECT ?, E.id FROM especializaciones E
             WHERE E.id IN (?)
               AND NOT EXISTS (SELECT 1 FROM especializacion_usuario X WHERE X.id_usuario = ? AND X.id_especializacion = E.id)`,
            [usuario.id, ids, usuario.id]
        );

        res.json({ "error": 0 });
    } catch (error)
    {
        console.error(error);
        res.status(500).json({ "error": 1, "mensaje": "No se pudieron guardar las especializaciones" });
    }
}

export const EliminoEspecializacion = async (req, res) =>
{
    let {id_especializacion} = req.body;

    let id_usuario = (req.session.idUsuario || 0);

    //Si el espacio de especializacion estaba vacio
    if(id_especializacion == "")
    {
        res.json({
            "error": 1,
            "mensaje": "No se selecciono especializacion",
        });
        return false;
    };

    //Si el usuario carga mas de un trabajo, separo las distintas id y hago una consulta agregando cada trabajo seleccionado
    var especializaciones = id_especializacion.split(",");
    especializaciones.forEach(function(e){
        connection.query(
            'DELETE FROM especializacion_usuario WHERE id_usuario = ? AND id_especializacion = ?',
            [id_usuario, e],
        )
    });

    res.json({
        "error": 0,
    });

}

export const InsertoImagenPerfil = async (req, res) => 
{
    //Obtengo el nombre de la imagen por multer
    var filename = '/Frontend/uploads/';

    if (!req.file || !req.file.filename) {
        filename += "usuario-sin-foto.png"
    } else
    {
        filename += req.file.filename;
    }

    const id_usuario = (req.session.idUsuario || 0);


    //Inserto la ruta donde esta guardada la imagen en la base de datos
    connection.query(
        'UPDATE usuarios SET path = ? WHERE id = ?',
        [filename, id_usuario],
        function (err, results) {
            if (err) 
            {
                console.error(err);
                res.status(500).json({ error: 'Error al obtener los datos' });
            } else 
            {
                res.json({
                    "error": 0,
                });
            }
        }
    );
};

export const InsertoImagenPortada = async (req, res) => 
{
    //Obtengo el nombre de la imagen por multer
    var filename = '/Frontend/uploads/';

    if (!req.file || !req.file.filename) {
        filename += "portada-sin-foto.png"
    } else
    {
        filename += req.file.filename;
    }

    const id_usuario = (req.session.idUsuario || 0);


    //Inserto la ruta donde esta guardada la imagen en la base de datos
    connection.query(
        'UPDATE usuarios SET path_portada = ? WHERE id = ?',
        [filename, id_usuario],
        function (err, results) {
            if (err) 
            {
                console.error(err);
                res.status(500).json({ error: 'Error al obtener los datos' });
            } else 
            {
                res.json({
                    "error": 0,
                });
            }
        }
    );
};

export const AgregoProyecto = async (req, res) => 
{
    //Los trabajos son de los profesionales. El usuario sale de la sesion validada (antes se usaba el id de la sesion sin comprobar nada).
    const usuario = await UsuarioLogeado(req.session.idUsuario || 0, req.session.token || 0);
    const rechazar = (codigo, mensaje) =>
    {
        //Si la foto ya se habia guardado en el disco y el pedido se rechaza, la borro para no dejar archivos huerfanos
        if (req.file && req.file.path) fs.promises.unlink(req.file.path).catch(() => {});
        return res.status(codigo).json({ "error": 1, "mensaje": mensaje });
    };
    if (!usuario) return rechazar(401, "Debes iniciar sesión para hacer esto");
    if (Number(usuario.especialista) !== 1) return rechazar(403, "Solo los profesionales pueden cargar trabajos");

    var filename = '/Frontend/uploads/';

    if (!req.file || !req.file.filename) {
        filename += "proyecto-default.jpg"
    } else
    {
        filename += req.file.filename;
    }
    
    const id_usuario = usuario.id;
    
    const titulo = texto(req.body.titulo, { min: 1, max: 150 });
    const descripcion = texto(req.body.descripcion ?? '', { max: 1000 });
    if (titulo === null) return rechazar(400, "El título está vacío o es demasiado largo");
    if (descripcion === null) return rechazar(400, "La descripción es demasiado larga (máximo 1000 caracteres)");

    //Inserto la ruta donde esta guardada la imagen en la base de datos
    connection.query(
        'INSERT proyectos (id_usuario, titulo, descripcion, path) VALUES (?,?,?,?)',
        [id_usuario, titulo, descripcion, filename],
        function (err, results) {
            if (err) 
            {
                console.error(err);
                res.status(500).json({ error: 'Error al cargar los datos' });
            } else 
            {
                res.json({
                    "error": 0,
                });
            }
        }
    );
};

export const EditoPerfil = async (req, res) => 
{
    const id_usuario = (req.session.idUsuario || 0);

    //Solo un usuario con sesion valida puede editar su perfil
    const logeado = await UsuarioLogeado(id_usuario, req.session.token || 0);
    if (!logeado)
    {
        return res.status(401).json({ "error": 1, "mensaje": "Debes iniciar sesión para hacer esto" });
    }

    //Obtengo y valido los datos ingresados por el usuario
    let {nombre, apellido, contacto, direccion, descripcion} = req.body;
    //El rol (cliente o profesional) NO se cambia desde aca: tiene sus propios pasos en "Mi panel" (convertirseprofesional / dejarprofesional).
    //Antes se aceptaba un "especialista" enviado por el navegador y alguien podia quedar como profesional sin especializaciones.
    const especialista = Number(logeado.especialista) === 1 ? 1 : 0;

    nombre = texto(nombre, { min: 1, max: 100 });
    apellido = texto(apellido, { min: 1, max: 255 });
    contacto = texto(contacto ?? '', { max: 100 });
    direccion = texto(direccion ?? '', { max: 255 });
    descripcion = texto(descripcion ?? '', { max: 2000 });

    const error = (mensaje) => res.json({ "error": 1, "mensaje": mensaje });

    if (nombre === null) return error("El nombre esta vacio o es demasiado largo");
    if (apellido === null) return error("El apellido esta vacio o es demasiado largo");
    if (contacto === null) return error("El contacto es demasiado largo");
    if (direccion === null) return error("La direccion es demasiado larga");
    if (descripcion === null) return error("La descripcion es demasiado larga (maximo 2000 caracteres)");
    //Un profesional necesita contacto y direccion para que lo puedan encontrar
    if (contacto === "" && especialista === 1) return error("El contacto esta vacio");
    if (direccion === "" && especialista === 1) return error("La direccion esta vacio");

    //Creo la consulta para cambiar los datos del usuario
    connection.query(
        'UPDATE usuarios SET nombre = ?, apellido = ?, contacto = ?, direccion = ?, descripcion = ? WHERE id = ?',
        [nombre, apellido, contacto, direccion, descripcion, id_usuario],

        function (err, results) 
        {
            if (err) 
            {
                console.error(err);
                res.status(500).json({ error: 'Error al obtener los datos' });
            } else 
            {
                //Devuelvo que NO hay error
                res.json({
                    "error": 0,
                })
            }
        }
    );
};

export const viewsTodosLosUsuarios = async (pagina, categoria) =>
{
    try
    {
        /*Antes, "categoria" (viene de la URL: /oficios/0?categoria=...) se pegaba dentro del SQL entre comillas:
        eso permitia una INYECCION SQL con solo editar la direccion. Ahora se valida que sea un numero y va como parametro (?).*/
        const idCategoria = entero(categoria, { min: 1 });

        let sql = "SELECT U.id, U.nombre, U.apellido, U.descripcion, U.destacado, U.direccion, U.path FROM usuarios U WHERE U.especialista = 1 ";
        const params = [];
        if (idCategoria !== null)
        {
            sql += "AND EXISTS(SELECT 1 FROM especializacion_usuario EU WHERE EU.id_especializacion = ? AND EU.id_usuario = U.id) ";
            params.push(idCategoria);
        }
        sql += "ORDER BY U.destacado DESC, U.id ASC";

        const [usuarios] = await connection.promise().query(sql, params);

        //Le agrego a cada usuario sus especializaciones (si no tiene ninguna, queda una lista vacia: antes esto tiraba un error y la pagina nunca terminaba de cargar)
        const listas = await Promise.all(usuarios.map((u) => getEspecializacionesUsuario(u.id)));
        usuarios.forEach((u, i) => { u.especializaciones = listas[i] || []; });
        return usuarios;
    } catch (error)
    {
        console.error(error);
        return [];
    }
}

export const getEspecialistasElegidos = async (req, res) =>
{
    try
    {
        const db = connection.promise();

        /*Antes, "ids_especializaciones" (texto que manda el navegador) se pegaba tal cual dentro del SQL:
        eso es una INYECCION SQL. Ahora me quedo solo con los numeros y los paso como parametro (?).*/
        const ids = listaEnteros(req.body.ids_especializaciones);
        const pagina = entero(req.body.pag, { min: 0, max: 100000 }) ?? 0;

        //Pido solo las columnas necesarias. Antes era "SELECT U.*" y se enviaba al navegador la contraseña y el token de cada usuario.
        //Filtros nuevos: zona (texto dentro de la direccion) y puntuacion minima (1 a 5)
        const zona = texto(req.body.zona, { max: 60 }) || '';
        const minPuntuacion = entero(req.body.min_puntuacion, { min: 1, max: 5 }) ?? 0;

        //Promedio y cantidad de reseñas de cada profesional, calculados en la misma consulta
        let sql = `SELECT U.id, U.nombre, U.apellido, U.contacto, U.descripcion, U.destacado, U.direccion, U.path,
                          ROUND(R.promedio, 1) AS promedio, COALESCE(R.cantidad, 0) AS cantidad_resenias
                   FROM usuarios U
                   LEFT JOIN (SELECT id_reseñado, AVG(puntuacion) AS promedio, COUNT(*) AS cantidad FROM reseñas GROUP BY id_reseñado) R
                          ON R.id_reseñado = U.id
                   WHERE U.especialista = 1`;
        const params = [];

        if (zona !== '')
        {
            //Escapo % y _ para que el texto del usuario se busque literal y no como comodines de LIKE
            sql += ' AND U.direccion LIKE ?';
            params.push('%' + zona.replace(/[\\%_]/g, '\\$&') + '%');
        }

        if (minPuntuacion > 0)
        {
            sql += ' AND COALESCE(R.promedio, 0) >= ?';
            params.push(minPuntuacion);
        }

        if (ids.length > 0)
        {
            sql += ' AND EXISTS (SELECT 1 FROM especializacion_usuario EU WHERE EU.id_especializacion IN (?) AND EU.id_usuario = U.id)';
            params.push(ids);
        }

        //"U.id" desempata: sin eso, los usuarios con el mismo "destacado" podian repetirse o saltearse entre paginas
        sql += ' ORDER BY U.destacado DESC, U.id ASC LIMIT 10 OFFSET ?';
        params.push(pagina * 10);

        const [usuarios] = await db.query(sql, params);

        //Una sola consulta trae las especializaciones de todos los usuarios de la pagina
        const porUsuario = new Map();
        if (usuarios.length > 0)
        {
            const [esp] = await db.query(
                `SELECT EU.id_usuario, EU.id_especializacion, E.especializacion AS nombre
                 FROM especializacion_usuario EU
                 LEFT JOIN especializaciones E ON E.id = EU.id_especializacion
                 WHERE EU.id_usuario IN (?)`,
                [usuarios.map((u) => u.id)]
            );
            for (const e of esp)
            {
                if (!porUsuario.has(e.id_usuario)) porUsuario.set(e.id_usuario, []);
                porUsuario.get(e.id_usuario).push({ ...e, nombre: e.nombre || '' });
            }
        }

        const logeado = !!(await UsuarioLogeado(req.session.idUsuario || 0, req.session.token || 0));

        res.json({
            "logeado": logeado,
            "usuarios": usuarios.map((u) => ({
                ...u,
                //El telefono solo se envia a quien inicio sesion (antes viajaba a todos y solo se ocultaba en pantalla)
                contacto: logeado ? u.contacto : null,
                //MySQL devuelve el promedio como texto: lo paso a numero (null si todavia no tiene reseñas)
                promedio: u.promedio === null || u.promedio === undefined ? null : Number(u.promedio),
                cantidad_resenias: Number(u.cantidad_resenias) || 0,
                especializaciones: porUsuario.get(u.id) || [],
            })),
            "error": 0,
        });
    } catch (error)
    {
        console.error(error);
        res.status(500).json({ "error": 1, "mensaje": "No se pudo realizar la búsqueda" });
    }
}

export const HabilitoReseña = async (req, res) => 
{
    try
    {
        const db = connection.promise();

        //Solo un usuario con sesion valida puede habilitar una reseña (antes se aceptaba cualquier visitante)
        const usuario = await UsuarioLogeado(req.session.idUsuario || 0, req.session.token || 0);
        if (!usuario)
        {
            return res.status(401).json({ "error": 1, "mensaje": "Debes iniciar sesión para contactar al profesional" });
        }

        const id_perfil = entero(req.body.id_perfil, { min: 1 });
        if (id_perfil === null)
        {
            return res.status(400).json({ "error": 1, "mensaje": "Perfil inválido" });
        }

        //Contactarse a uno mismo no habilita nada, pero tampoco es un error
        if (id_perfil !== usuario.id)
        {
            const [existe] = await db.query('SELECT id FROM usuarios WHERE id = ? AND especialista = 1', [id_perfil]);
            if (existe.length === 0)
            {
                return res.status(404).json({ "error": 1, "mensaje": "No encontramos a ese profesional" });
            }

            const [ya] = await db.query(
                'SELECT 1 FROM reseña_habilitada WHERE id_reseñador = ? AND id_reseñado = ?',
                [usuario.id, id_perfil]
            );
            if (ya.length === 0)
            {
                await db.query('INSERT reseña_habilitada (id_reseñador, id_reseñado) VALUES (?,?)', [usuario.id, id_perfil]);
            }
        }

        res.json({ "error": 0 });
    } catch (error)
    {
        console.error(error);
        res.status(500).json({ "error": 1, "mensaje": "Error al cargar los datos" });
    }
};

export const AgregoReseña = async (req, res) => 
{
    try
    {
        const db = connection.promise();

        //Antes cualquiera (incluso sin sesion) podia publicar reseñas: el control de "habilitada" estaba solo en la pantalla
        const usuario = await UsuarioLogeado(req.session.idUsuario || 0, req.session.token || 0);
        if (!usuario)
        {
            return res.status(401).json({ "error": 1, "mensaje": "Debes iniciar sesión para dejar una reseña" });
        }

        const id_perfil = entero(req.body.id_perfil, { min: 1 });
        const puntuacion = entero(req.body.puntuacion, { min: 1, max: 5 });
        const descripcion = texto(req.body.descripcion ?? '', { max: 1000 });

        if (id_perfil === null || puntuacion === null)
        {
            return res.status(400).json({ "error": 1, "mensaje": "La puntuación debe ser un número del 1 al 5" });
        }
        if (descripcion === null)
        {
            return res.status(400).json({ "error": 1, "mensaje": "La reseña es demasiado larga (máximo 1000 caracteres)" });
        }
        if (id_perfil === usuario.id)
        {
            return res.status(400).json({ "error": 1, "mensaje": "No podés reseñarte a vos mismo" });
        }

        //Solo puede reseñar quien se contacto con el profesional (tiene la reseña habilitada)
        const [habilitada] = await db.query(
            'SELECT 1 FROM reseña_habilitada WHERE id_reseñador = ? AND id_reseñado = ?',
            [usuario.id, id_perfil]
        );
        if (habilitada.length === 0)
        {
            return res.status(403).json({ "error": 1, "mensaje": "Primero tenés que contactar al profesional para poder reseñarlo" });
        }

        //Una reseña por persona y profesional (evita llenar el perfil de puntuaciones repetidas)
        const [previa] = await db.query(
            'SELECT 1 FROM reseñas WHERE id_reseñador = ? AND id_reseñado = ?',
            [usuario.id, id_perfil]
        );
        if (previa.length > 0)
        {
            return res.status(409).json({ "error": 1, "mensaje": "Ya dejaste una reseña para este profesional" });
        }

        const fechaFormateada = new Date().toISOString().split('T')[0]; // AAAA-MM-DD
        await db.query(
            'INSERT reseñas (id_reseñador, id_reseñado, fecha, puntuacion, descripcion) VALUES (?,?,?,?,?)',
            [usuario.id, id_perfil, fechaFormateada, puntuacion, descripcion]
        );

        res.json({ "error": 0 });
    } catch (error)
    {
        console.error(error);
        res.status(500).json({ "error": 1, "mensaje": "Error al cargar los datos" });
    }
};

function CrearToken()
{
    //Token aleatorio criptograficamente seguro (antes era md5 de un numero entre 0 y 200000, facil de adivinar)
    var token = generarToken();

    //Creo y retorno una promesa para esperar la ejecucion de la consulta a la base de datos. Una vez terminado puedo obter el resultado por el resolve (se devuelve el valor indicado) o por reject (si es rechazada)
    return new Promise(function(resolve)
    {
        connection.query('SELECT * FROM usuarios WHERE token = ?' , 
        [token],
        function(err, results)
        {
            if(results[0] === undefined)
            {
                //Una vez finalizado y sin encontrar token repetido, resuelvo la promesa devolviendo "token"
                resolve(token);
            } else
            {
                //Una vez finalizado y encontrando un token repetido, resuelvo la promesa llamando nuevamente la funcion
                resolve(CrearToken());
            }
        })
    });
}

function ComprueboEmailExistente(email)
{
    return new Promise(function(resolve)
    {
        connection.query('SELECT * FROM usuarios WHERE email = ?',
        [email],
        function(err, results)
        {
            if (results[0] === undefined)
            {
                resolve(0);
            } else
            {
                resolve(1);
            }
        });
    });
}

function getEspecializacionesUsuario(id_usuario) {
    return new Promise (function(resolve)
    {
        //Obtengo el nombre de la especializacion correspondiente por medio del id del usuario
        var sql = 'SELECT EU.*, IF(E.especializacion IS NULL, "", E.especializacion) as nombre FROM especializacion_usuario EU LEFT JOIN especializaciones E ON (E.id = EU.id_especializacion) WHERE id_usuario = ? ';
        connection.query(sql,
            [id_usuario],
            function (err, especializaciones) {
                resolve(especializaciones);
            }
        );
    });
}


/* ============================================================
   MI PANEL: cambiar de rol y eliminar la cuenta
   ============================================================ */

//Un cliente pasa a ofrecer sus servicios SIN crear otro usuario
export const ConvertirseEnProfesional = async (req, res) =>
{
    try
    {
        const usuario = await UsuarioLogeado(req.session.idUsuario || 0, req.session.token || 0);
        if (!usuario) return res.status(401).json({ "error": 1, "mensaje": "Debes iniciar sesión para hacer esto" });
        if (Number(usuario.especialista) === 1) return res.status(400).json({ "error": 1, "mensaje": "Tu cuenta ya ofrece servicios" });

        const contacto = texto(req.body.contacto, { min: 1, max: 100 });
        const direccion = texto(req.body.direccion, { min: 3, max: 255 });
        const descripcion = texto(req.body.descripcion, { min: 10, max: 2000 });
        const ids = listaEnteros(req.body.especializaciones, { max: 20 });

        const falla = (mensaje) => res.status(400).json({ "error": 1, "mensaje": mensaje });

        //El telefono se usa para abrir WhatsApp: tiene que tener entre 8 y 15 numeros
        const digitos = (contacto || '').replace(/\D/g, '');
        if (contacto === null || digitos.length < 8 || digitos.length > 15) return falla("Ingresá un teléfono válido (entre 8 y 15 números, con la característica)");
        if (direccion === null) return falla("Ingresá tu dirección o zona de trabajo");
        if (descripcion === null) return falla("Contá brevemente tu trabajo (entre 10 y 2000 caracteres)");
        if (ids.length === 0) return falla("Elegí al menos una especialización");

        const db = connection.promise();
        //Solo se aceptan especializaciones que existen de verdad
        const [validas] = await db.query('SELECT id FROM especializaciones WHERE id IN (?)', [ids]);
        if (validas.length !== ids.length) return falla("Alguna de las especializaciones elegidas no existe");

        //Todo o nada: si falla la carga de especializaciones, el usuario no queda como profesional "a medias"
        await enTransaccion(connection, async (cx) =>
        {
            await cx.query(
                'UPDATE usuarios SET contacto = ?, direccion = ?, descripcion = ?, especialista = 1 WHERE id = ?',
                [contacto, direccion, descripcion, usuario.id]
            );
            await cx.query('DELETE FROM especializacion_usuario WHERE id_usuario = ?', [usuario.id]);
            await cx.query(
                'INSERT INTO especializacion_usuario (id_usuario, id_especializacion) VALUES ?',
                [ids.map((id) => [usuario.id, id])]
            );
        });

        res.json({ "error": 0 });
    } catch (error)
    {
        console.error(error);
        res.status(500).json({ "error": 1, "mensaje": "No se pudo completar el cambio. Intentá de nuevo." });
    }
}

//El profesional deja de aparecer en las busquedas. Sus reseñas y trabajos se conservan por si vuelve.
export const DejarDeSerProfesional = async (req, res) =>
{
    try
    {
        const usuario = await UsuarioLogeado(req.session.idUsuario || 0, req.session.token || 0);
        if (!usuario) return res.status(401).json({ "error": 1, "mensaje": "Debes iniciar sesión para hacer esto" });
        if (Number(usuario.especialista) !== 1) return res.status(400).json({ "error": 1, "mensaje": "Tu cuenta no ofrece servicios" });

        await enTransaccion(connection, async (cx) =>
        {
            await cx.query('UPDATE usuarios SET especialista = 0 WHERE id = ?', [usuario.id]);
            await cx.query('DELETE FROM especializacion_usuario WHERE id_usuario = ?', [usuario.id]);
        });

        res.json({ "error": 0 });
    } catch (error)
    {
        console.error(error);
        res.status(500).json({ "error": 1, "mensaje": "No se pudo completar el cambio. Intentá de nuevo." });
    }
}

//Borra un archivo subido (foto) solo si esta dentro de uploads, no es una imagen por defecto y nadie mas la usa
async function borrarArchivoSubido(db, ruta)
{
    try
    {
        const prefijo = '/Frontend/uploads/';
        if (typeof ruta !== 'string' || !ruta.startsWith(prefijo)) return;
        const nombre = path.basename(ruta);
        if (nombre.endsWith('-sin-foto.png')) return;

        const [enUso] = await db.query(
            'SELECT 1 FROM usuarios WHERE path = ? OR path_portada = ? UNION SELECT 1 FROM proyectos WHERE path = ? LIMIT 1',
            [ruta, ruta, ruta]
        );
        if (enUso.length > 0) return;

        const carpeta = path.resolve('Frontend/uploads');
        const archivo = path.resolve(carpeta, nombre);
        if (path.dirname(archivo) !== carpeta) return;       //nunca salir de la carpeta uploads
        await fs.promises.unlink(archivo);
    } catch (error)
    {
        //Si no se pudo borrar la foto no pasa nada: la cuenta ya se elimino
        if (error.code !== 'ENOENT') console.error('[eliminar cuenta] no se pudo borrar un archivo:', error.message);
    }
}

export const EliminarCuenta = async (req, res) =>
{
    try
    {
        const usuario = await UsuarioLogeado(req.session.idUsuario || 0, req.session.token || 0);
        if (!usuario) return res.status(401).json({ "error": 1, "mensaje": "Debes iniciar sesión para hacer esto" });

        const password = req.body.password;
        if (typeof password !== 'string' || password === '' || password.length > 128)
        {
            return res.status(400).json({ "error": 1, "mensaje": "Ingresá tu contraseña para confirmar" });
        }

        const db = connection.promise();
        const [filas] = await db.query('SELECT password, es_admin, path, path_portada FROM usuarios WHERE id = ?', [usuario.id]);
        const fila = filas[0];
        if (!fila) return res.status(404).json({ "error": 1, "mensaje": "No encontramos tu cuenta" });

        //Una cuenta administradora no se elimina desde aca (evita dejar el sitio sin administrador por un descuido)
        if (Number(fila.es_admin) === 1)
        {
            return res.status(403).json({ "error": 1, "mensaje": "Una cuenta de administrador no se puede eliminar desde acá" });
        }

        //Pedir la contraseña evita que alguien con la sesion abierta (compu prestada) borre la cuenta
        const { valida } = await verificarPassword(password, fila.password);
        if (!valida) return res.status(403).json({ "error": 1, "mensaje": "La contraseña no es correcta" });

        const [proyectos] = await db.query('SELECT path FROM proyectos WHERE id_usuario = ?', [usuario.id]);

        await enTransaccion(connection, async (cx) =>
        {
            await cx.query('DELETE FROM especializacion_usuario WHERE id_usuario = ?', [usuario.id]);
            await cx.query('DELETE FROM proyectos WHERE id_usuario = ?', [usuario.id]);
            await cx.query('DELETE FROM `reseñas` WHERE `id_reseñador` = ? OR `id_reseñado` = ?', [usuario.id, usuario.id]);
            await cx.query('DELETE FROM `reseña_habilitada` WHERE `id_reseñador` = ? OR `id_reseñado` = ?', [usuario.id, usuario.id]);
            await cx.query('DELETE FROM usuarios WHERE id = ?', [usuario.id]);
        });

        //Con la cuenta ya eliminada, se borran sus fotos (si nadie mas las usa)
        for (const ruta of [fila.path, fila.path_portada, ...proyectos.map((p) => p.path)])
        {
            await borrarArchivoSubido(db, ruta);
        }

        req.session.destroy(() =>
        {
            res.clearCookie('connect.sid');
            res.json({ "error": 0 });
        });
    } catch (error)
    {
        console.error(error);
        res.status(500).json({ "error": 1, "mensaje": "No se pudo eliminar la cuenta. Intentá de nuevo." });
    }
}
