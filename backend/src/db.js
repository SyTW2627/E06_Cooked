import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  connectionTimeoutMillis: 5000
});

pool.on('error', (error) => {
  console.error('Error de PostgreSQL:', error.message);
});