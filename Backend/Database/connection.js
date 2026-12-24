import mysql from 'mysql2';
import {PORT, DB_HOST, DB_USER, DB_PASSWORD, DB_NAME} from './configuracion.js';

/*Un "pool" es un grupo de conexiones que se reutilizan y se reconectan solas.
Con una sola conexion (createConnection), si MySQL la cerraba por inactividad la pagina quedaba rota hasta reiniciar.
Se usa igual que antes: connection.query(sql, parametros, callback).*/
const connection = mysql.createPool({
  host: DB_HOST,
  port: PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

export {connection};
