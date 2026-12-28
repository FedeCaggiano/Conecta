import express from 'express';
import session from 'express-session';

import UsuariosRoutes from './Backend/Routes/usuarios.js';
import viewsRoutes from './Backend/Routes/views.js';
import { cabecerasSeguras, soloMismoOrigen } from './Backend/Middlewares/seguridad.js';


const app = express();

app.set('view engine', 'ejs');
app.set('port' , 3000);

//Para que funcione la carpeta de uploads (evita que la url sea la ubicacion de la carpeta sea una ruta express)
app.use('/uploads', express.static('uploads'));
/*Le dice a Express que debe servir archivos estáticos desde la carpeta Frontend y configurar automáticamente el tipo MIME correctamente para los archivos CSS. */
app.use('/Frontend', express.static('Frontend')); 

//Cabeceras de seguridad y rechazo de POST que vengan de otro sitio (CSRF)
app.use(cabecerasSeguras);
app.use(soloMismoOrigen);

//Limito el tamaño de lo que se puede enviar (las fotos van por multer, que tiene su propio limite)
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(express.json({ limit: '100kb' }));
//Ya no uso cors(): la pagina y la API salen del mismo servidor, asi que no hace falta abrirla a otros sitios.

/*El secreto de la sesion viene de una variable de entorno (SESSION_SECRET), no del codigo.
En desarrollo local, si no esta definida, uso un valor de prueba. En produccion es obligatoria.*/
const SESSION_SECRET = process.env.SESSION_SECRET || (process.env.NODE_ENV === 'production' ? null : 'secreto-solo-para-desarrollo');
if (!SESSION_SECRET)
{
    throw new Error('Falta definir la variable de entorno SESSION_SECRET');
}

//Detras de un proxy (Vercel, Render...) hace falta para que la cookie "secure" funcione
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

//Configuro el session
app.use(session({
    secret: SESSION_SECRET,
    cookie: {
        maxAge: 7 * 24 * 60 * 60 * 1000,                     //7 dias (antes eran ~104 dias)
        httpOnly: true,                                       //el JavaScript de la pagina no puede leer la cookie
        sameSite: 'lax',                                      //el navegador no la manda en pedidos que vienen de otros sitios
        secure: process.env.NODE_ENV === 'production',        //en produccion solo viaja por HTTPS
    },
    resave: false,
    saveUninitialized: false,                                 //no crea sesion para visitantes que no iniciaron sesion
  }));

app.use(UsuariosRoutes);
app.use(viewsRoutes);

//Cualquier direccion que no exista muestra la pagina 404 (antes aparecia el texto "Cannot GET ...")
app.use((req, res) => res.status(404).render('../Frontend/views/pages/404'));

export default app;