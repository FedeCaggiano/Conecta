/*
Ejecuta varias consultas como una unica operacion: o se hacen todas, o no se hace ninguna.
Ejemplo: al eliminar una cuenta se borran sus reseñas, trabajos y el usuario. Si fallara a la mitad,
sin transaccion quedaria una cuenta "a medio borrar"; con transaccion la base vuelve al estado anterior (rollback).
*/
export async function enTransaccion(pool, funcion)
{
    const cx = await pool.promise().getConnection();
    try
    {
        await cx.beginTransaction();
        const resultado = await funcion(cx);
        await cx.commit();
        return resultado;
    } catch (error)
    {
        try { await cx.rollback(); } catch (e) { console.error('[transaccion] rollback fallido:', e.message); }
        throw error;
    } finally
    {
        cx.release();
    }
}
