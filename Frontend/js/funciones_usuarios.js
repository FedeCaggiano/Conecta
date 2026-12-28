
/*Direccion base de las llamadas al servidor. Antes estaba escrita a mano como "http://localhost:3000/",
lo que rompia la pagina al abrirla por otra direccion (127.0.0.1, la IP de la red, un dominio).
Con "/" siempre se usa el mismo servidor que entrego la pagina.*/
const URL_BASE = "/";

/*Cuando el servidor responde con error HTTP (401 sin sesion, 400 datos invalidos, 429 demasiados intentos...),
jQuery no ejecuta "success". Este avisador general muestra el mensaje que mando el servidor.*/
$(document).ajaxError(function (evento, xhr)
{
    var mensaje = xhr.responseJSON && xhr.responseJSON.mensaje;
    alert(mensaje || "Ocurrió un error. Intentá de nuevo en unos instantes.");
    window.Enviando = 0;
});

/*Convierte un texto en HTML seguro: "<" ">" "&" y comillas pasan a ser texto comun.
Se usa SIEMPRE que un dato que viene de la base (nombre, descripcion...) se arma dentro de HTML, para que
nadie pueda guardar codigo como su descripcion y ejecutarlo en el navegador de otros (ataque XSS).*/
function esc(valor)
{
    return String(valor ?? "").replace(/[&<>"']/g, function (c)
    {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
}


function RegistrarUsuario(especificaciones)
{
    //Creo bandera para que no registre ajaxs mientras hay uno en ejecucion
    if (window.Enviando == 1) return false;
    window.Enviando = 1;

    var nombre = especificaciones.get('nombre');
    var apellido = especificaciones.get('apellido');
    var contacto = especificaciones.get('contacto');
    var email = especificaciones.get('email');
    var password = especificaciones.get('password');
    var trabaja = especificaciones.get('trabaja');
    var direccion = especificaciones.get('direccion');
    var descripcion = especificaciones.get('descripcion');
    var especializacion_id = especificaciones.get('especializacion_id');

    //Comienzo el ajax para registrar los datos inciales
    $.ajax(
        {
           "url": URL_BASE + "registrousuario",
           "type": "POST",
           "dataType": "json",
           "data":
           {
                "nombre": nombre,
                "apellido": apellido,
                "contacto": contacto,
                "email": email,
                "password": password,
                "especialista": trabaja,
                "direccion": direccion,
                "descripcion": descripcion,
           },
           success: function(r)
           {
            window.Enviando = 0;
                //Si ocurrio un error en el lado del servidor 
                if(r.error == 1)
                {            
                    alert(r.mensaje);
                } else
                {
                    alert("Usuario creado exitosamente");
                    //Ejecuto el mismo ajax de iniciar sesion para que automaticamente ingrese con el usuario que se acaba de registrar
                    $.ajax(
                        {
                           "url": URL_BASE + "usuario",
                           "type": "POST",
                           "dataType": "json",
                           "data":
                           {
                                "email": email,
                                "password": password,
                           },
                           success: function(r)
                           {         
                                //Si ocurrio un error en el lado del servidor       
                                if(r.error == 1)
                                {                            
                                    console.log("error");
                                    alert(r.mensaje);
                                } else
                                {
                                    //Si trabaja, comienza el ajax para asignar el trabajo que se selecciono 
                                    if (r.usuario.especialista != 0)
                                    {
                                        $.ajax(
                                            {
                                                "url": URL_BASE + "asignoespecializacion",
                                                "type": "POST",
                                                "dataType": "json",
                                                "data":
                                                {
                                                    "id_usuario": r.usuario.id,
                                                    "id_especializacion": especializacion_id,
                                                },
                                                success: function(r)
                                                {                                              
                                                    if(r.error == 1)
                                                    {                                                
                                                        console.log("error");
                                                        alert(r.mensaje);
                                                    } else
                                                    {                                                                                                        
                                                        location.href="/registro2";
                                                    }
                                                }
                                            })
                                    } else
                                    {  
                                        if(r.error == 1)
                                        {
                                            console.log("error");
                                            alert(r.mensaje);
                                        } else
                                        {
                                            location.href="/registro2";
                                        }
                                    }
                                }
                           }
                        })
                    
                }
           }
        })
};

function BuscarUsuario(especificaciones)
{
    //Creo bandera para que no haga un ajaxs mientras hay uno en ejecucion
    if (window.Enviando == 1) return false;
    window.Enviando = 1;

    var email = especificaciones.get('email');
    var password = especificaciones.get('password');

    //Comienza el ajax para buscar al usuario ingresado
    $.ajax(
        {
           "url": URL_BASE + "usuario",
           "type": "POST",
           "dataType": "json",
           "data":
           {
                "email": email,
                "password": password,
           },
           success: function(r)
           {
                window.Enviando = 0;
        
                if(r.error == 1){
                    console.log("error");
                    alert(r.mensaje);
                } else {
                    location.href = destinoDespuesDeLogin();
                }
           }
        })
}

function ValidarUsuario() 
{
    $.ajax({
        "url": URL_BASE + "usuariovalidado",
        "type": "POST",
        "dataType": "json",
        "data": 
        {
        },
        success: function (r) 
        {
            if (r.error != 0) 
            {
                console.log("error");
                alert(r.mensaje);
                sessionStorage.setItem("IdUsuario", "");
                sessionStorage.setItem("Token", "");
                location.href = "/iniciarSesion";
            } else 
            {
                console.log("validado");
            }
        }
    });
}

function InsertarImagenes(datosPerfil, datosPortada)
{   
    //Comienzan los ajaxs para cargar ambas fotos al servidor y base de datos
    $.ajax(
        {
           "url": URL_BASE + "insertoimagenperfil",
           "type": "POST",
           "processData": false,
           "contentType": false,           
           "dataType": "json",
           "data": datosPerfil,
           success: function(data)
           {
                $.ajax(
                {
                    "url": URL_BASE + "insertoimagenportada",
                    "type": "POST",
                    "processData": false,
                    "contentType": false,
                    "dataType": "json",
                    "data": datosPortada,
                    success: function (data) 
                    {
                        alert("Foto agregada correctamente");
                        location.href = destinoDespuesDeLogin();
                    }
                })
           }
        })
}

function AgregarProyecto(datos)
{

    var titulo = datos.get('titulo');

    if(titulo == "")
    {
      alert("Debe ingresar un titulo para el proyecto");
      return false;
    }
    
    $.ajax(
        {
           "url": URL_BASE + "agregoproyecto",
           "type": "POST",
           "processData": false,
           "contentType": false,           
           "dataType": "json",
           "data": datos,
           success: function(data)
           {
               alert("Proyecto agregado correctamente");
               location.reload();
           }
        })
}

function CerrarSesion()
{
    $.ajax({
        "url": URL_BASE + "cerrarsesion",
        "type": "POST",
        "dataType": "json",
        "data": 
        {
        },
        success: function (r) 
        {
            alert(r.mensaje);
            location.href="/";
        }
    });
}

function EditoPerfil(datos) {
    //Creo bandera para que no registre ajaxs mientras hay uno en ejecucion
    if (window.Enviando == 1) return false;
    window.Enviando = 1;

    var nombre = datos.get('nombre');
    var apellido = datos.get('apellido');
    var contacto = datos.get('contacto');
    var direccion = datos.get('direccion');
    var descripcion = datos.get('descripcion');
    var especialista = datos.get('especialista');
    var espElegidas = datos.get('espElegidas');

    //Comienzo el ajax para registrar los datos inciales
    $.ajax(
    {
        "url": URL_BASE + "editoperfil",
        "type": "POST",
        "dataType": "json",
        "data":
        {
            "nombre": nombre,
            "apellido": apellido,
            "contacto": contacto,
            "direccion": direccion,
            "descripcion": descripcion,
            "especialista": especialista,
        },
        success: function (r) 
        {
            window.Enviando = 0;
            if (r.error == 1) 
            {
                alert(r.mensaje);
                return false;
            } else
            {
                alert("Perfil modificado exitosamente");
                AgregoEspecializacion(espElegidas)
                return true;
            }
        }
    })
}

function EditarImagenes(datos)
{
    //Creo bandera para que no registre ajaxs mientras hay uno en ejecucion
    if (window.Enviando == 1) return false;
    window.Enviando = 1;
    if (datos.get("tipo") == "perfil")
    {
        $.ajax(
        {
            "url": URL_BASE + "insertoimagenperfil",
            "type": "POST",
            "processData": false,
            "contentType": false,           
            "dataType": "json",
            "data": datos,
            success: function(data)
            {
                window.Enviando = 0;
                alert("Foto actualizada correctamente");
                location.reload();
            }
        })

    } else
    {
        $.ajax(
        {
            "url": URL_BASE + "insertoimagenportada",
            "type": "POST",
            "processData": false,
            "contentType": false,
            "dataType": "json",
            "data": datos,
            success: function (data) 
            {
                window.Enviando = 0;
                alert("Foto actualizada correctamente");
                location.reload();
            }
        })
    }
}

function AgregoEspecializacion(datos)
{
    $.ajax(
    {
        "url": URL_BASE + "asignoespecializacion",
        "type": "POST",
        "dataType": "json",
        "data": 
        {
            "id_especializacion": datos,
        },
        success: function(r)
        {
            if (r.error != 1)
            {
                alert("Especializaciones agregadas correctamente");
                location.reload();
            }
        }
    })
}

function EliminoEspecializaciones(datos)
{
    $.ajax(
    {
        "url": URL_BASE + "eliminoespecializacion",
        "type": "POST",
        "dataType": "json",
        "data": 
        {
            "id_especializacion": datos,
        },
        success: function(r)
        {
            if (r.error != 1)
            {
                alert("Especializaciones eliminadas correctamente");
                location.reload();
            }
        }
    })
}

function preHabilitoReseña(e) {
    var idPersona = $(e).parent().attr('data-id');
    HabilitoReseña(idPersona, urlWhatsapp($(e).data("numero-ws")));
}

//Boton de WhatsApp de la pagina de perfil: abre el chat y habilita la reseña, igual que en las tarjetas
function contactarWhatsapp(idPerfil, e) {
    HabilitoReseña(idPerfil, urlWhatsapp($(e).data("numero-ws")));
}

function HabilitoReseña(perfil_id, redirigir)
{
    $.ajax(
    {
        "url": URL_BASE + "habilitoresenia",
        "type": "POST",
        "dataType": "json",
        "data": 
        {
            "id_perfil": perfil_id,
        },
        success: function(r)
        {
            if (r.error != 1)
            {
                window.open(redirigir, '_blank'); 
            }
        }
    })
}

function AñadirReseña(perfil_id, descripcion, puntuacion)
{
    $.ajax(
        {
            "url": URL_BASE + "agregoresenia",
            "type": "POST",
            "dataType": "json",
            "data": 
            {
                "id_perfil": perfil_id,
                "descripcion": descripcion,
                "puntuacion": puntuacion,
            },
            success: function(r)
            {
                if (r.error != 1)
                {
                    alert("Reseña agregada correctamente");
                    location.reload();
                }
            }
        })
}

/*
Volver a donde estaba el usuario despues de iniciar sesion o registrarse.
Ej: un visitante toca "Contactar por WhatsApp" en un perfil -> /iniciarSesion?motivo=contactar&volver=/perfil/20
Se guarda en sessionStorage (dura mientras la pestaña este abierta) y se usa cuando termina el login/registro.
Solo se aceptan rutas internas ("/algo"): un "//sitio-malo.com" o "https://..." se descarta (evita redirecciones abiertas).
*/
function esRutaInterna(ruta)
{
    return typeof ruta === "string" && /^\/(?![\/\\])/.test(ruta) && ruta.length < 300;
}

function guardarDestino()
{
    try
    {
        var params = new URLSearchParams(location.search);
        var volver = params.get("volver");
        if (esRutaInterna(volver))
        {
            sessionStorage.setItem("volverA", volver);
            sessionStorage.setItem("motivoVolver", params.get("motivo") === "contactar" ? "contactar" : "");
        }
    } catch (e) {}
}

function destinoDespuesDeLogin()
{
    var destino = "/";
    try
    {
        var guardado = sessionStorage.getItem("volverA");
        if (esRutaInterna(guardado)) destino = guardado;
        sessionStorage.removeItem("volverA");
        sessionStorage.removeItem("motivoVolver");
    } catch (e) {}
    return destino;
}

//Muestra el aviso "Para contactar necesitas una cuenta" en las paginas de login y registro
function mostrarAvisoContacto()
{
    try
    {
        var aviso = document.getElementById("aviso-contacto");
        if (aviso && sessionStorage.getItem("motivoVolver") === "contactar") aviso.hidden = false;
    } catch (e) {}
}

//Filtros extra de la busqueda (los completa oficios.ejs). Se envian junto con las especializaciones elegidas.
var FILTROS = { zona: "", minPuntuacion: 0 };

//Estrellas con promedio. El numero se fuerza a 0-5 antes de usarlo, asi no se puede colar texto en el HTML.
//Usa caracteres de texto (no iconos) para no depender de Font Awesome y permitir medias estrellas.
function htmlEstrellas(promedio, cantidad)
{
    cantidad = parseInt(cantidad, 10) || 0;
    if (promedio === null || promedio === undefined || cantidad === 0)
    {
        return '<div class="valoracion sin-resenias">Sin reseñas todavía</div>';
    }
    var p = Math.max(0, Math.min(5, Number(promedio) || 0));
    var texto = p.toFixed(1).replace(".", ",");
    return '<div class="valoracion" title="' + texto + ' de 5">' +
           '<span class="estrellas-valor" style="--p:' + p + '" aria-hidden="true">★★★★★</span> ' +
           '<strong>' + texto + '</strong> ' +
           '<span class="valoracion-cantidad">(' + cantidad + (cantidad === 1 ? ' reseña' : ' reseñas') + ')</span>' +
           '</div>';
}

//Arma el link de WhatsApp. Si el numero es argentino sin codigo de pais (10 digitos), le agrega 549.
function urlWhatsapp(numero)
{
    var d = String(numero || "").replace(/\D/g, "").replace(/^0+/, "");
    if (d.length === 10) d = "549" + d;
    return "https://wa.me/" + d;
}

function AgregoEspecialistasElegidos(ids, pag)
{
    //Dejo solo numeros, comas y parentesis: este texto se vuelca despues dentro de un atributo onclick
    ids = String(ids).replace(/[^0-9,()]/g, "");
    pag = parseInt(pag, 10) || 0;

    $.ajax(         //Ajax para traer los productos de mi base de datos y ponerlos en la pagina
    {    
        "url": URL_BASE + "especialistaselegidos",
        "type": "POST", 
        "dataType": "json",
        "data": 
        {
            "ids_especializaciones": ids,
            "pag": pag,
            "zona": FILTROS.zona,
            "min_puntuacion": FILTROS.minPuntuacion,
        },
        "success": function(r)
        {
            var contador = -1;     //-1 = no hubo ningun resultado (antes quedaba sin valor y se mostraba mal la paginacion)

            $("#personas").empty();             //vacío mi tabla antes de mostrar los productos cargados
            $("#tablero #fin").remove();     
            $("#tablero .botones").remove();         

            r.usuarios.forEach(function(c, index){    //recorro el array que devuelve el success que contiene la info de mis productos, lo almaceno en item
               
                contador = index;

                let elemento =         //creo una variable elemento la cual tiene el codigo html necesario para agregar una fila a mi tabla de la pagina con el contenido de un producto
                `
                    <div class="persona" data-numero-personas="${r.usuarios.length}" >
                    <div class="row">
                    <div class="col-md-3">
                    <div class="imagen">
                `

                if(c.path != ""){ 
                    elemento +=
                    `
                    <div class="imagen-container">
                        <img class="img-fluid" src="${esc(c.path)}">
                    </div>
                    `
                } else {
                    elemento +=
                    `
                    <div class="imagen-container">
                        <img class="img-fluid" src="Frontend/img/usuario-sin-foto.png">
                    </div>
                    `
                }; 

                elemento +=
                `
                    </div>
                    </div>
                    </div>
                    <div class="col-md-9">
                      <div class="info-persona" data-id="${esc(c.id)}">
                `
                c.especializaciones.forEach(function(e){ 

                    elemento += 
                    `
                    <div class="especialidades">
                        <h3>
                        ${esc(e.nombre)}
                        </h3>
                    </div>
                    `
                }) 

                elemento +=
                `
                    <a class="nombre" href="/perfil/${esc(c.id)}">
                        ${esc(c.nombre)} ${esc(c.apellido)}
                `
                if (c.destacado != 0) { 

                    elemento +=
                    `
                    <i class="fa-solid fa-star"></i>
                    `
                };

                elemento +=
                `
                    </a>
                    ${htmlEstrellas(c.promedio, c.cantidad_resenias)}
                    <div class="descripcion">
                        <p>${esc(c.descripcion)}</p>
                    </div>
                    <div class="ubicacion">
                        <i class="fa-solid fa-location-dot"></i>
                        <p>${esc(c.direccion)}</p>
                    </div>
                `

                if (r.logeado) { 

                    elemento +=
                    `
                    <div class="whatsapp btn-perfil-inf wsLoged" onclick="preHabilitoReseña(this)" data-numero-ws="${esc(c.contacto)}">
                        <a class="numeroColor">
                        <i class="fab fa-whatsapp"></i>
                        ${esc(c.contacto)}
                        </a>
                    </div>
                    `
                } else { 
                
                    elemento +=
                    `
                    <a class="ver-perfil" href="/perfil/${esc(c.id)}">Ir al Perfil<i class="fa-solid fa-arrow-right"></i></a>
                    `
                }

                elemento +=
                ` 
                    </div>
                    </div>
                    </div>
                    </div>
                `
                
            
                $("#personas").append(elemento);  //agrego la variable elemento al div de personas

            })

            if(contador < 9)
            {
                if(pag > 0)
                {
                    var fin_usuarios =
                    `
                        <h1 id="fin" data-fin="1">NO HAY MAS USUARIOS</h1>
                        <div class="botones">
                          <a class="anterior" onclick="AgregoEspecialistasElegidos('${ids}' , ${pag-1})">Anterior</a>
                          <a class="siguiente" >Siguiente<i class="fa-solid fa-arrow-right"></i></a>
                        </div>
                    `
                } else
                {
                    var mensajeFin = (r.usuarios.length === 0) ? "No encontramos profesionales con esos filtros" : "NO HAY MAS USUARIOS";
                    var fin_usuarios =
                    `
                        <h1 id="fin" data-fin="1">${mensajeFin}</h1>
                        <div class="botones">
                          <a class="anterior">Anterior</a>
                          <a class="siguiente" >Siguiente<i class="fa-solid fa-arrow-right"></i></a>
                        </div>
                    `
                }
            } else
            {
                if(pag > 0)
                {
                    var fin_usuarios =
                    `
                        <div class="botones">
                          <a class="anterior" onclick="AgregoEspecialistasElegidos('${ids}',${pag-1})" >Anterior</a>
                          <a class="siguiente" onclick="AgregoEspecialistasElegidos('${ids}',${pag+1})" >Siguiente<i class="fa-solid fa-arrow-right"></i></a>
                        </div>
                    `
                } else
                {
                    var fin_usuarios =
                    `
                        <div class="botones">
                          <a class="anterior" >Anterior</a>
                          <a class="siguiente" onclick="AgregoEspecialistasElegidos('${ids}',${pag+1})" >Siguiente<i class="fa-solid fa-arrow-right"></i></a>
                        </div>
                    `
                }
            }
            $("#tablero").append(fin_usuarios);

        }
    })
}
