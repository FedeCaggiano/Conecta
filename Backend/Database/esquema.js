import { connection } from './connection.js';

/*
Prepara la base de datos al arrancar el servidor. Es "idempotente": se puede ejecutar todas las veces
que quieras, solo hace lo que falta. Asi alcanza con importar conectaoficios.sql y arrancar la app.

Cambios que aplica sobre la base original:
 1. usuarios.es_admin   -> el administrador se guarda en la base (antes se decidia con "id <= 5" en el codigo).
 2. reseñas.descripcion -> pasa de INT a TEXT (antes no se podia guardar el texto de una reseña).
*/
export async function asegurarEsquema()
{
    const db = connection.promise();

    try
    {
        //1. Columna de administrador. Los usuarios con id 1 a 5 eran admin por la regla vieja: se mantienen asi UNA sola vez.
        const [col] = await db.query(
            "SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'usuarios' AND COLUMN_NAME = 'es_admin'"
        );
        if (col[0].n === 0)
        {
            await db.query('ALTER TABLE usuarios ADD COLUMN es_admin TINYINT(1) NOT NULL DEFAULT 0');
            await db.query('UPDATE usuarios SET es_admin = 1 WHERE id <= 5');
            console.log('[esquema] Agregada usuarios.es_admin (los usuarios con id 1 a 5 quedaron como admin, igual que antes).');
        }

        //2. El texto de las reseñas estaba definido como numero
        const [tipo] = await db.query(
            "SELECT DATA_TYPE AS tipo FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reseñas' AND COLUMN_NAME = 'descripcion'"
        );
        if (tipo[0] && tipo[0].tipo === 'int')
        {
            await db.query('ALTER TABLE `reseñas` MODIFY `descripcion` TEXT NULL');
            await db.query("UPDATE `reseñas` SET `descripcion` = '' WHERE `descripcion` = '0'");
            console.log('[esquema] reseñas.descripcion ahora es TEXT.');
        }
    } catch (error)
    {
        console.error('[esquema] No se pudo preparar la base de datos:', error.message);
        console.error('[esquema] Revisa que MySQL este encendido, que la base exista y que el usuario tenga permiso para modificar tablas.');
    }
}
