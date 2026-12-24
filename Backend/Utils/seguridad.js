import crypto from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(crypto.scrypt);

const LARGO_CLAVE = 64;

/*
Hashea una contraseña con scrypt (incluido en Node, no requiere instalar nada).
Formato guardado: scrypt$<salt en hex>$<hash en hex>
Cada contraseña tiene su propio salt aleatorio, asi dos usuarios con la misma contraseña no tienen el mismo hash.
*/
export async function hashearPassword(password)
{
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await scrypt(password, salt, LARGO_CLAVE);
    return `scrypt$${salt}$${hash.toString('hex')}`;
}

//Los usuarios viejos tienen la contraseña guardada como MD5 (32 caracteres hexadecimales)
function esHashMD5(guardado)
{
    return /^[a-f0-9]{32}$/i.test(guardado);
}

function compararSeguro(a, b)
{
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/*
Verifica una contraseña contra lo guardado en la base.
Devuelve { valida, necesitaActualizar }:
- valida: true si la contraseña es correcta
- necesitaActualizar: true si era un hash MD5 viejo y conviene reemplazarlo por uno scrypt
*/
export async function verificarPassword(password, guardado)
{
    if (typeof password !== 'string' || typeof guardado !== 'string')
    {
        return { valida: false, necesitaActualizar: false };
    }

    //Usuario viejo con MD5: verifico y marco que hay que migrarlo
    if (esHashMD5(guardado))
    {
        const md5 = crypto.createHash('md5').update(password).digest('hex');
        const valida = compararSeguro(md5, guardado);
        return { valida, necesitaActualizar: valida };
    }

    const partes = guardado.split('$');
    if (partes.length !== 3 || partes[0] !== 'scrypt')
    {
        return { valida: false, necesitaActualizar: false };
    }

    const [, salt, hashGuardado] = partes;
    const hash = await scrypt(password, salt, LARGO_CLAVE);
    return { valida: compararSeguro(hash.toString('hex'), hashGuardado), necesitaActualizar: false };
}

//Token aleatorio e impredecible para la sesion (reemplaza a md5 de un numero al azar)
export function generarToken()
{
    return crypto.randomBytes(32).toString('hex');
}
