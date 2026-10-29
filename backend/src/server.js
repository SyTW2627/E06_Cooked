import express from 'express';
import { pool } from './db.js';

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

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

app.listen(port, () => {
  console.log(`API de Cooked en http://localhost:${port}/cook`);
});