const express = require('express');
const axios = require('axios');
const cors = require('cors');
const app = express();

app.use(cors());

app.get('/get-lista', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) return res.status(400).send('URL não fornecida');
  
  try {
    const response = await axios.get(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://saimo-tv.com.br/',
        'Origin': 'https://saimo-tv.com.br/'
      },
      responseType: 'text'
    });
    res.send(response.data);
  } catch (error) {
    res.status(500).send('Erro ao buscar dados do gateway');
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Gateway Service is running on port ${PORT}...`);
});
