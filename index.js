const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');
const app = express();

app.use(cors());

async function getSaimoList(targetUrl) {
    let browser;
    try {
        // Lança o Chrome em modo "headless" (invisível) e com flags para rodar no Render
        browser = await puppeteer.launch({
            args: [
                '--no-sandbox', 
                '--disable-setuid-sandbox', 
                '--disable-dev-shm-usage'
            ],
            headless: "new"
        });

        const page = await browser.newPage();
        
        // Disfarça o navegador para não ser detectado como robô
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        // 1. Entra na home para pegar os cookies e tokens de sessão
        await page.goto('https://saimo-tv.com.br/', { waitUntil: 'networkidle2', timeout: 60000 });

        // 2. Agora que temos a sessão, tenta acessar a URL da lista
        // O Puppeteer vai executar o JS da página e a lista será descriptografada no navegador
        await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 60000 });

        // 3. Extrai todo o conteúdo de texto da página (que já deve estar descriptografado)
        const content = await page.evaluate(() => {
            return document.body.innerText;
        });

        return content;
    } catch (e) {
        console.error("Erro no Puppeteer:", e.message);
        throw e;
    } finally {
        if (browser) await browser.close();
    }
}

app.get('/get-lista', async (req, res) => {
    const targetUrl = req.query.url;
    if (!targetUrl) return res.status(400).send('URL não fornecida');

    try {
        const data = await getSaimoList(targetUrl);
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.send(data);
    } catch (error) {
        res.status(500).send(`Erro no Espião: ${error.message}`);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Espião Saimo rodando na porta ${PORT}...`);
});
