import express from 'express';
import { pool } from './db.js';
import authRoutes from './routes/auth.routes.js';
import recetasRoutes from './routes/recetas.routes.js';
import categoriasRoutes from './routes/categorias.routes.js';
import usuariosRoutes from './routes/usuario.routes.js';
import cors from 'cors';
import resenasRoutes from './routes/resenas.routes.js';
import socialRoutes from './routes/social.routes.js';

import {
  directorioImagenesRecetas
} from './middleware/imagen-receta.middleware.js';

import {
  directorioAvatares
} from './middleware/avatar.middleware.js';

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(cors({ origin: 'http://localhost:4200' }));
app.use(express.json());

app.use(
  '/api/imagenes/avatars',
  express.static(directorioAvatares, {
    dotfiles: 'deny',
    index: false,
    setHeaders: res => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
  })
);

app.use(
  '/api/imagenes/recetas',
  express.static(directorioImagenesRecetas, {
    dotfiles: 'deny',
    index: false,
    setHeaders: res => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
  })
);

app.use('/api/categorias', categoriasRoutes);
app.use('/api/usuario', usuariosRoutes);
app.use('/api/social', socialRoutes);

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

app.use('/api/auth', authRoutes);


app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno' });
});

app.listen(port, () => {
  console.log(`API de Cooked en http://localhost:${port}/cook`);
});