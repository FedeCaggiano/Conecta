import {connection} from '../Database/connection.js';

export const viewEspecializaciones = () =>
{
    return new Promise (function(resolve)
    {
        connection.query(
            'SELECT especializaciones.id, especializaciones.especializacion, categorias.categoria FROM especializaciones JOIN categorias ON especializaciones.id_categoria = categorias.id ORDER BY especializaciones.id_categoria ASC',
            function (err, results) {
                resolve(results);
            }
        );
    });
    
}


export const viewEspecializacionesNueva = () =>
{
    return new Promise (function(resolve)
    {
        connection.query(
            "SELECT * FROM categorias ORDER BY id ASC",
            function (err, categorias) {
                if (err || !categorias)
                {
                    console.error(err);
                    resolve([]);
                    return;
                }

                //Una promesa por categoria para traer sus especializaciones
                Promise.all(categorias.map((categoria) => getEspecializacionesByCategorias(categoria.id)))
                    .then((listas) => {
                        categorias.forEach((categoria, i) => {
                            categoria.especializaciones = listas[i] || [];
                        });
                        //Las categorias sin especializaciones no se muestran (antes una categoria vacia hacia que la pagina no terminara de cargar)
                        resolve(categorias.filter((c) => c.especializaciones.length > 0));
                    })
                    .catch((error) => {
                        console.error(error);
                        resolve([]);
                    });
            }
        );
    });
}

export const viewEspecializacionUsuario = () =>
{
    return new Promise (function(resolve)
    {
        connection.query(
            'SELECT * FROM especializacion_usuario',
            function (err, results) {
                resolve(results);
            }
        );
    });
}

export const getEspecializacionPerfil = (id_usuario) =>
{
    return new Promise(function(resolve)
    {
        var sql = "SELECT eu.id_especializacion, e.especializacion, c.categoria ";
        sql += "FROM especializacion_usuario eu ";
        sql += "INNER JOIN especializaciones e ON eu.id_especializacion = e.id ";
        sql += "INNER JOIN categorias c ON e.id_categoria = c.id ";
        sql += "WHERE eu.id_usuario = ? ";
        connection.query(
            sql,
            [id_usuario],
            function(err, results)
            {
                if (err)
                {
                    console.log(err);
                } else
                {
                    resolve(results);
                }
            }
        )
    })
}

function getEspecializacionesByCategorias(id_categoria) {
    return new Promise (function(resolve)
    {
        //Obtengo la especializacion correspondiente por medio del id de la cateogira
        var sql = 'SELECT especializaciones.id, especializaciones.especializacion, categorias.categoria, especializaciones.id_categoria FROM especializaciones JOIN categorias ON especializaciones.id_categoria = categorias.id WHERE categorias.id = ? ORDER BY especializaciones.id_categoria ASC';
        connection.query(sql,
            [id_categoria],
            function (err, especializaciones) {
                if (err) console.error(err);
                resolve(especializaciones || []);
            }
        );
    });
}