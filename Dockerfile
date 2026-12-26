const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');
const app = express();

app.use(cors());

app.get('/get-lista', async (req, res) => {
    const targetUrl = req.query.url || 'https://saimo-tv.com.br/home';
    
    let browser;
    try {
        // Lança o navegador usando o caminho do Chromium instalado via Dockerfile
        browser = await puppeteer.launch({
            executablePath: '/usr/bin/chromium', 
            args: [
                '--no-sandbox', 
                '--disable-setuid-sandbox', 
                '--disable-dev-shm-usage',
                '--disable-gpu',
                '--no-zygote',
                '--single-process'
            ],
            headless: "new"
        });
        
        const page = await browser.newPage();
        
        // Disfarça o navegador para evitar bloqueios de bot
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        // Acessa a URL e espera a página carregar completamente
        await page.goto(targetUrl, { 
            waitUntil: 'networkidle2', 
            timeout: 60000 
        });
        
        // Extrai o texto final da página que já foi processado pelo site
        const content = await page.evaluate(() => {
            return document.body.innerText;
        });

        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.send(content);
    } catch (error) {
        console.error("Erro detalhado:", error);
        res.status(500).send('Erro ao capturar sinal: ' + error.message);
    } finally {
        if (browser) await browser.close();
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Espião Saimo rodando na porta ${PORT} com Chromium nativo...`);
});
