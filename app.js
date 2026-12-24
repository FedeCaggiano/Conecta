import express from 'express';
import session from 'express-session';
import cors from 'cors';

import UsuariosRoutes from './Backend/Routes/usuarios.js';
import viewsRoutes from './Backend/Routes/views.js';


const app = express();

app.set('view engine', 'ejs');
app.set('port' , 3000);

//Para que funcione la carpeta de uploads (evita que la url sea la ubicacion de la carpeta sea una ruta express)
app.use('/uploads', express.static('uploads'));
/*Le dice a Express que debe servir archivos estáticos desde la carpeta Frontend y configurar automáticamente el tipo MIME correctamente para los archivos CSS. */
app.use('/Frontend', express.static('Frontend')); 

app.use(express.urlencoded());
app.use(express.json());
app.use(cors());

/*El secreto de la sesion viene de una variable de entorno (SESSION_SECRET), no del codigo.
En desarrollo local, si no esta definida, uso un valor de prueba. En produccion es obligatoria.*/
const SESSION_SECRET = process.env.SESSION_SECRET || (process.env.NODE_ENV === 'production' ? null : 'secreto-solo-para-desarrollo');
if (!SESSION_SECRET)
{
    throw new Error('Falta definir la variable de entorno SESSION_SECRET');
}

//Configuro el session
app.use(session({
    secret: SESSION_SECRET,
    cookie: { maxAge: 9000000000 },
    resave: false,
    saveUninitialized: true,
  }));

app.use(UsuariosRoutes);
app.use(viewsRoutes);

export default app;