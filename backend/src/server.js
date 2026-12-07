import express from 'express';
import { pool } from './db.js';
import authRoutes from './routes/auth.routes.js';
import recetasRoutes from './routes/recetas.routes.js';
import categoriasRoutes from './routes/categorias.routes.js';
import usuariosRoutes from './routes/usuario.routes.js';
import cors from 'cors';
import resenasRoutes from './routes/resenas.routes.js';
import socialRoutes from './routes/social.routes.js';
import recetasGuardadasRoutes from './routes/recetas-guardadas.routes.js';
import recuperacionRoutes from './routes/recuperacion.routes.js';
import ingredientesRoutes from './routes/ingredientes.routes.js'
import preparacionesRoutes from './routes/preparaciones.routes.js';
import imagenesPasosRoutes from './routes/imagenes-pasos.routes.js';
import despensaRoutes from './routes/despensa.routes.js';
import planificadorRoutes from './routes/planificador.routes.js';
import temporizadoresRoutes from './routes/temporizadores.routes.js';
import sesionRoutes from './routes/sesion.routes.js';
import afinidadRoutes from './routes/afinidad.routes.js';
import notificacionesRoutes from './routes/notificaciones.routes.js';
import reverseRoutes from './routes/reverse.routes.js';

const app = express();
app.disable('x-powered-by');
const port = Number(process.env.PORT ?? 3000);

app.use(cors({ origin: 'http://localhost:4200' }));
app.use(express.json());


app.use('/api/categorias', categoriasRoutes);
app.use('/api/usuario', usuariosRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/recetas-guardadas', recetasGuardadasRoutes);
app.use('/api/ingredientes', ingredientesRoutes);
app.use('/api/preparaciones', preparacionesRoutes);
app.use('/api/recetas', imagenesPasosRoutes);
app.use('/api/despensa', despensaRoutes);
app.use('/api/planificador', planificadorRoutes);
app.use('/api/preparaciones', temporizadoresRoutes);
app.use('/api/notificaciones', notificacionesRoutes);
app.use('/api/reverse', reverseRoutes);

app.get('/cook', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT current_database(), current_user'
    );

    res.json({
      status: 'ok',
      message: 'API de Cooked conectada a PostgreSQL',
      database: result.rows[0].current_database,
      dbUser: result.rows[0].current_user
    });
  } catch (error) {
    console.error('Error de conexión:', error.message);

    res.status(503).json({
      status: 'error',
      message: 'No se pudo conectar con PostgreSQL'
    });
  }
});

app.use('/api/recetas', recetasRoutes);
app.use('/api/recetas', resenasRoutes);
app.use('/api/recetas', afinidadRoutes);

app.use('/api/auth', authRoutes);
app.use('/api/auth', sesionRoutes);
app.use('/api/auth', recuperacionRoutes);


app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'El cuerpo de la petición debe ser un JSON válido.',
    });
  }

  console.error(err);

  return res.status(500).json({
    error: 'Error interno',
  });
});

app.listen(port, () => {
  console.log(`API de Cooked en http://localhost:${port}/cook`);
});