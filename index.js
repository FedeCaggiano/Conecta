import app from './app.js';
import { asegurarEsquema } from './Backend/Database/esquema.js';

//Primero dejo la base lista (columnas nuevas, si faltan) y despues levanto el servidor
await asegurarEsquema();

app.listen(app.get('port'), () =>
{
    console.log(`ConectaOficios funcionando en http://localhost:${app.get('port')}`);
});
