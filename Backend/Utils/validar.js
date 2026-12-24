/*
Funciones chicas para validar lo que llega desde el navegador.
Regla de oro: todo dato que viene en req.body / req.query / req.params es texto que puede
haber sido modificado por cualquiera, asi que se valida en el servidor antes de usarlo.
*/

//Devuelve un numero entero si "valor" lo es (y esta dentro del rango), si no devuelve null
export function entero(valor, { min = -Infinity, max = Infinity } = {})
{
    let n;
    if (typeof valor === 'number')
    {
        n = valor;
    } else if (typeof valor === 'string' && /^-?\d+$/.test(valor.trim()))
    {
        n = parseInt(valor.trim(), 10);
    } else
    {
        return null;
    }
    if (!Number.isSafeInteger(n) || n < min || n > max) return null;
    return n;
}

//Extrae una lista de ids numericos de un texto como "(1, 2, 3)" o "1,2,3" (o de un array). Sin repetidos.
export function listaEnteros(valor, { max = 50 } = {})
{
    const texto = Array.isArray(valor) ? valor.join(',') : String(valor ?? '');
    const numeros = (texto.match(/\d+/g) || []).map(Number).filter(Number.isSafeInteger);
    return [...new Set(numeros)].slice(0, max);
}

//Devuelve el texto sin espacios de los costados si cumple el largo pedido, si no devuelve null
export function texto(valor, { min = 0, max = 255 } = {})
{
    if (typeof valor !== 'string') return null;
    const t = valor.trim();
    if (t.length < min || t.length > max) return null;
    return t;
}

//Email con forma usuario@dominio.ext (se usa al registrarse)
export function emailValido(email)
{
    return typeof email === 'string' && email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export const PASSWORD_MINIMO = 8;

//Contraseña nueva: minimo 8 caracteres (el maximo evita que alguien mande textos enormes para trabar el hash)
export function passwordValida(password)
{
    return typeof password === 'string' && password.length >= PASSWORD_MINIMO && password.length <= 128;
}
