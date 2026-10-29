import express from 'express';

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.get('/cook', (req, res) => {
  res.json({
    status: 'ok',
    message: 'API de Cooked funcionando'
  });
});

app.listen(port, () => {
  console.log(`API de Cooked en http://localhost:${port}/cook`);
});