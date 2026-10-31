import pg from 'pg';
pg.types.setTypeParser(20, Number); // 20 = bigint

const { Pool } = pg;

export const pool = new Pool({
  connectionTimeoutMillis: 5000
});

pool.on('error', (error) => {
  console.error('Error de PostgreSQL:', error.message);
});