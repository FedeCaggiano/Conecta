import {Router} from 'express';
import {getUsuarios , UsuarioLogeandose, UsuarioValidado, RegistroUsuario, InsertoImagenPerfil, AsignoEspecializacion, InsertoImagenPortada, AgregoProyecto, CerrarSesion, EditoPerfil, EliminoEspecializacion, HabilitoReseña, AgregoReseña, getEspecialistasElegidos, ConvertirseEnProfesional, DejarDeSerProfesional, EliminarCuenta} from '../Controllers/usuarios.js'

import multer from 'multer';
import { limitarIntentos, requiereLogin } from '../Middlewares/seguridad.js';

/*multerStorage es donde se van a almacenar los archivos y tiene varios parametros:
-destination es la carpeta en la que vamos a guardar (uploads en este caso)
-filename es el nombre del archivo que guardamos*/
const multerStorage = multer.diskStorage(
{
    destination: (req, file, cb) =>
    {
        cb(null, "Frontend/uploads");
    },
    filename: (req, file, cb) =>
    {
        //Dejo solo caracteres seguros en el nombre original para evitar nombres raros o maliciosos
        const nombreSeguro = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
        cb(null, `${Date.now()}.${nombreSeguro}`);
    },
});

//Limites para las subidas: solo imagenes y de hasta 2 MB
const TAMANIO_MAXIMO_MB = 2;
const TIPOS_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

//variable que encapsula el modulo multer
const upload = multer({
    storage: multerStorage,
    limits: { fileSize: TAMANIO_MAXIMO_MB * 1024 * 1024 },
    fileFilter: (req, file, cb) =>
    {
        if (TIPOS_PERMITIDOS.includes(file.mimetype))
        {
            cb(null, true);
        } else
        {
            cb(new Error('TIPO_NO_PERMITIDO'));
        }
    },
});

/*Envuelvo upload.single para responder en JSON (como el resto de la app) cuando el archivo no es valido,
en vez de dejar que Express devuelva una pagina de error*/
const subirImagen = (campo) => (req, res, next) =>
{
    upload.single(campo)(req, res, function (err)
    {
        if (!err) return next();

        let mensaje = 'No se pudo subir el archivo';
        if (err.code === 'LIMIT_FILE_SIZE') mensaje = `La imagen supera el tamaño máximo de ${TAMANIO_MAXIMO_MB} MB`;
        if (err.message === 'TIPO_NO_PERMITIDO') mensaje = 'Solo se permiten imágenes (JPG, PNG, WEBP o GIF)';

        res.status(400).json({ "error": 1, "mensaje": mensaje });
    });
};

const router = Router();

router.get('/usuarios' , getUsuarios);
//Maximo 10 intentos de login cada 15 minutos por IP (frena que alguien pruebe contraseñas una tras otra)
router.post('/usuario' , limitarIntentos({ max: 10, mensaje: 'Demasiados intentos de inicio de sesión. Probá de nuevo en 15 minutos.' }), UsuarioLogeandose);
router.post('/usuariovalidado' , UsuarioValidado);
//Maximo 10 registros por hora por IP (frena la creacion masiva de cuentas falsas)
router.post('/registrousuario' , limitarIntentos({ ventanaMs: 60 * 60 * 1000, max: 10, mensaje: 'Demasiados registros desde esta conexión. Probá más tarde.' }), RegistroUsuario);
router.post('/asignoespecializacion' , AsignoEspecializacion);
router.post('/eliminoespecializacion' , EliminoEspecializacion)
router.post('/cerrarsesion', CerrarSesion);
router.post('/editoperfil', EditoPerfil);
router.post('/habilitoresenia', HabilitoReseña);
router.post('/agregoresenia', AgregoReseña);
router.post('/especialistaselegidos', getEspecialistasElegidos);

//Mi panel: cambiar de rol y eliminar la cuenta
router.post('/convertirseprofesional', ConvertirseEnProfesional);
router.post('/dejarprofesional', DejarDeSerProfesional);
//Maximo 10 intentos cada 15 minutos (pide la contraseña, asi que se frena el "probar contraseñas")
router.post('/eliminarcuenta', limitarIntentos({ max: 10, mensaje: 'Demasiados intentos. Probá de nuevo en unos minutos.' }), EliminarCuenta);

//Subida de archivo
router.post('/insertoimagenperfil', requiereLogin, subirImagen("usuarioFoto"), InsertoImagenPerfil);
router.post('/insertoimagenportada', requiereLogin, subirImagen("usuarioFoto"), InsertoImagenPortada);
router.post('/agregoproyecto', requiereLogin, subirImagen("imagen"), AgregoProyecto);

export default router;