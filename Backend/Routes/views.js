import { Router } from 'express';
import { viewUsuariosEspecialistas, UsuarioLogeado, getUsuario, viewsTodosLosUsuarios, viewProyectos, getReseñaHabilitada, viewReseñasPerfil, AdminLogeado} from '../Controllers/usuarios.js'
import { viewEspecializacionUsuario, viewEspecializaciones, getEspecializacionPerfil, viewEspecializacionesNueva } from '../Controllers/especializaciones.js';
import { connection } from '../Database/connection.js';

const router = Router();

router.get('/', function (req, res) {

    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var admin = AdminLogeado(idUsuario, tokenUsuario);
    var usuarioLogeado = UsuarioLogeado(idUsuario, tokenUsuario);

    var usuariosEspecialistas = viewUsuariosEspecialistas(0);
    var especializaciones = viewEspecializaciones();
    var especializacionUsuario = viewEspecializacionUsuario();
    usuariosEspecialistas.then(function (usuarios) {
        especializaciones.then(function (especializacion) {
            especializacionUsuario.then(function (userEspecializacion) {
                usuarioLogeado.then(function (userLogeado) {
                    admin.then(function(adminlogeado)
                    {
                        res.render("../Frontend/views/pages/index", {
                            "usuariosEsp": usuarios,
                            "especializacion": especializacion,
                            "especializacionUsuario": userEspecializacion,
                            "adminLogeado": adminlogeado,
                            "usuarioLogeado": userLogeado,
                            "user_id": idUsuario,
                        });
                    })
                })
            })
        })
    })
});

router.get('/iniciarSesion', function (req, res) {
    res.render('../Frontend/views/pages/iniciarSesion')
});

router.get('/oficios/:pag', function (req, res) {

    var categoria = req.query.categoria || "";
    var pagina = req.params.pag;
    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var admin = AdminLogeado(idUsuario, tokenUsuario);
    var usuarioLogeado = UsuarioLogeado(idUsuario, tokenUsuario);

    //var usuariosEspecialistas = viewUsuariosEspecialistas(pagina);
    var usuariosEspecialistas = viewsTodosLosUsuarios(pagina, categoria);

    //var especializaciones = viewEspecializaciones();
    var especializaciones = viewEspecializacionesNueva();
    usuariosEspecialistas.then(function (usuarios) {
        especializaciones.then(function (especializacion) {
            usuarioLogeado.then(function (logeado) {
                admin.then(function(adminLogeado){
                    usuarios.sort(function(a, b){
                        return a.destacado - b.destacado;
                    })
                    usuarios.reverse();
    
                    res.render("../Frontend/views/pages/oficios", {
                        "usuariosEsp": usuarios,
                        "especializacion": especializacion,
                        "adminLogeado": adminLogeado,
                        "usuarioLogeado": logeado,
                        "pag": pagina,
                        "user_id": idUsuario,
                    });
                })

            })
        })
    })
});

router.get('/registro', function (req, res) {
    var especializaciones = viewEspecializaciones()
    especializaciones.then(function (especializacion) {
        res.render("../Frontend/views/pages/registro", {
            "especializacion": especializacion,
        });
    })
});

router.get('/registro2', function (req, res) {
    res.render('../Frontend/views/pages/registro2')
});

router.get('/perfil/:id', function (req, res) {

    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var admin = AdminLogeado(idUsuario, tokenUsuario);
    var usuarioLogeado = UsuarioLogeado(idUsuario, tokenUsuario);

    var idPerfil = req.params.id;
    var idUsuario = (req.session.idUsuario || 0);
    var usuarioPerfil = getUsuario(idPerfil);
    var especializacionPerfil = getEspecializacionPerfil(idPerfil);
    var proyectosPerfil = viewProyectos(idPerfil);
    var especializaciones = viewEspecializaciones();
    var reseñaHabilitada = getReseñaHabilitada(idUsuario,idPerfil);
    var reseñasPerfil = viewReseñasPerfil(idPerfil);

    usuarioPerfil.then(function (usuario) {
        //Los perfiles de clientes son privados: solo los ve su dueño (o un admin). Un perfil que no existe tambien da 404.
        Promise.all([usuarioLogeado, admin]).then(function (quien) {
            var soyDueno = quien[0] && usuario && quien[0].id === usuario.id;
            if (!usuario || (Number(usuario.especialista) !== 1 && !soyDueno && !quien[1]))
            {
                return res.status(404).render('../Frontend/views/pages/404');
            }
        especializacionPerfil.then(function (perfilEsp) {
            usuarioLogeado.then(function (logeado) {
                proyectosPerfil.then(function (proyectos) {
                    especializaciones.then(function (especializacion) {
                        reseñaHabilitada.then(function(habilitada) { 
                            reseñasPerfil.then(function(reseñas) {
                                admin.then(function(adminLogeado)
                                {                          
                                    res.render('../Frontend/views/pages/perfil', {
                                        "user": usuario,
                                        "id": logeado ? logeado.id : 0,   //solo cuenta como "dueño" quien tiene la sesion validada
                                        "perfilEsp": perfilEsp,
                                        "adminLogeado": adminLogeado,
                                        "usuarioLogeado": logeado,
                                        "proyectos": proyectos,
                                        "especializacion": especializacion,
                                        "puedeReseñar": habilitada,
                                        "reseñas": reseñas,
                                    });
                                })
                            })
                        })
                    })
                })
            })
        })
        })

    })
});

router.get('/panel', async function (req, res) {

    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var logeado = await UsuarioLogeado(idUsuario, tokenUsuario);
    if (!logeado) return res.redirect('/iniciarSesion');

    var adminLogeado = await AdminLogeado(idUsuario, tokenUsuario);
    var especializacion = (await viewEspecializaciones()) || [];
    var perfilEsp = (await getEspecializacionPerfil(logeado.id)) || [];

    //Solo se pasan los datos que la pagina necesita (nunca la contraseña ni el token)
    var usuario = {
        id: logeado.id, nombre: logeado.nombre, apellido: logeado.apellido, email: logeado.email,
        contacto: logeado.contacto, direccion: logeado.direccion, descripcion: logeado.descripcion,
        especialista: Number(logeado.especialista) === 1 ? 1 : 0, path: logeado.path,
    };

    res.render('../Frontend/views/pages/panel', {
        "user": usuario,
        "usuarioLogeado": usuario,
        "adminLogeado": adminLogeado,
        "especializacion": especializacion,
        "perfilEsp": perfilEsp,
    });
});

router.get('/admin', function (req, res) {

    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var admin = AdminLogeado(idUsuario, tokenUsuario);
    admin.then(function(adminLogeado)
    { 
        if (adminLogeado)
        {
            let cantDestacados, cantEspecializaciones, cantUsuarios;
            
            // Consulta SQL para contar los registros en las tablas
            const queryCategorias = 'SELECT COUNT(*) AS total FROM usuarios WHERE destacado = 1';
            connection.query(queryCategorias, (error1, results1) => {
                if (error1) {
                    console.error('Error al contar los registros en categorias:', error1);
                    res.status(500).send('Error al contar los registros en categorias');
                    return;
                }
                cantDestacados = results1[0].total;
        
                
                const queryEspecializaciones = 'SELECT COUNT(*) AS total FROM especializaciones';
                connection.query(queryEspecializaciones, (error2, results2) => {
                    if (error2) {
                        console.error('Error al contar los registros en especializaciones:', error2);
                        res.status(500).send('Error al contar los registros en especializaciones');
                        return;
                    }
                    cantEspecializaciones = results2[0].total;
        
                    
                    const queryUsuarios = 'SELECT COUNT(*) AS total FROM usuarios';
                    connection.query(queryUsuarios, (error3, results3) => {
                        if (error3) {
                            console.error('Error al contar los registros en usuarios:', error3);
                            res.status(500).send('Error al contar los registros en usuarios');
                            return;
                        }
                        cantUsuarios = results3[0].total;
        
                        
                        res.render('../Frontend/views/pages/admin.ejs', {
                            adminLogeado,
                            cantDestacados,
                            cantEspecializaciones,
                            cantUsuarios,
                        });
                    });
                });
            });
        } else
        {
            res.render('../Frontend/views/pages/error.ejs');
        }
    })
});

router.get('/destacar', function (req, res) {

    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var usuarioLogeado = UsuarioLogeado(idUsuario, tokenUsuario);

    usuarioLogeado.then(function (userLogeado) {
    res.render('../Frontend/views/pages/destacar', {
        "usuarioLogeado": userLogeado,
    })
    })
});

//tablas del admin

router.get('/categorias', (req, res) => {

    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var admin = AdminLogeado(idUsuario, tokenUsuario);
    admin.then(function(adminLogeado)
    { 
        if (adminLogeado)
        {
            connection.query('SELECT * FROM categorias', (error, results) => {
                if (error) {
                    console.error('Error al obtener los nombres de las tablas:', error);
                    res.status(500).send('Error al obtener los nombres de las tablas');
                    return;
                }
                res.render('../Frontend/views/pages/tablas-admin/categorias', { categorias: results, adminLogeado }); // Renderiza la vista EJS con los nombres de las tablas
            });
        } else
        {
            res.render('../Frontend/views/pages/error.ejs');
        }
    })
});




// router.get('/categorias', (req, res) => {
//     const queryCategorias = 'SELECT * FROM categorias';
//     const resultados = {};
//     connection.query(queryCategorias, (errorCategorias, resultadosCategorias) => {
//         if (errorCategorias) {
//             console.error('Error al obtener los datos de la tabla "Categorias":', errorCategorias.stack);
//             res.sendStatus(500); // Envía una respuesta de error al cliente
//             return;
//         }
//         resultados.categorias = resultadosCategorias;
//         res.render('categorias', { datos: resultados });
//     })
// })

router.get('/especializaciones', (req, res) => {

    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var admin = AdminLogeado(idUsuario, tokenUsuario);
    admin.then(function(adminLogeado)
    { 
        if (adminLogeado)
        {
            connection.query('SELECT * FROM especializaciones', (error, results) => {
                if (error) {
                    console.error('Error al obtener los nombres de las tablas:', error);
                    res.status(500).send('Error al obtener los nombres de las tablas');
                    return;
                }
                res.render('../Frontend/views/pages/tablas-admin/especializaciones', { especializaciones: results, adminLogeado }); // Renderiza la vista EJS con los nombres de las tablas
            });
        } else
        {
            res.render('../Frontend/views/pages/error.ejs');
        }
    })

});

router.get('/especializacionDeUsuario', function (req, res) {
    
    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var admin = AdminLogeado(idUsuario, tokenUsuario);
    admin.then(function(adminLogeado)
    { 
        if (adminLogeado)
        {
            connection.query('SELECT * FROM especializacion_usuario', (error, results) => {
                if (error) {
                    console.error('Error al obtener los nombres de las tablas:', error);
                    res.status(500).send('Error al obtener los nombres de las tablas');
                    return;
                }
                res.render('../Frontend/views/pages/tablas-admin/especializacionDeUsuario', { especializacionUsuario: results, adminLogeado }); // Renderiza la vista EJS con los nombres de las tablas
            });
        } else
        {
            res.render('../Frontend/views/pages/error.ejs');
        }
    })

});

router.get('/proyectos', (req, res) => {
    
    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var admin = AdminLogeado(idUsuario, tokenUsuario);
    admin.then(function(adminLogeado)
    { 
        if (adminLogeado)
        {  
            connection.query('SELECT * FROM proyectos', (error, results) => {
                if (error) {
                    console.error('Error al obtener los nombres de las tablas:', error);
                    res.status(500).send('Error al obtener los nombres de las tablas');
                    return;
                }
                res.render('../Frontend/views/pages/tablas-admin/proyectos', { proyectos: results, adminLogeado }); // Renderiza la vista EJS con los nombres de las tablas
            });
        } else
        {
            res.render('../Frontend/views/pages/error.ejs');
        }
    })
});

router.get('/usuariosAdmin', (req, res) => {
    
    var idUsuario = (req.session.idUsuario || 0);
    var tokenUsuario = (req.session.token || 0);

    var admin = AdminLogeado(idUsuario, tokenUsuario);
    admin.then(function(adminLogeado)
    { 
        if (adminLogeado)
        {  
            //Sin password ni token: el panel de admin no necesita verlos
            connection.query('SELECT id, email, nombre, apellido, contacto, destacado, especialista, direccion, path, path_portada FROM usuarios', (error, results) => {
                if (error) {
                    console.error('Error al obtener los nombres de las tablas:', error);
                    res.status(500).send('Error al obtener los nombres de las tablas');
                    return;
                }
                res.render('../Frontend/views/pages/tablas-admin/usuariosAdmin', { usuariosAdmin: results, adminLogeado }); // Renderiza la vista EJS con los nombres de las tablas
            });
        } else
        {
            res.render('../Frontend/views/pages/error.ejs');
        }
    })
});

export default router;