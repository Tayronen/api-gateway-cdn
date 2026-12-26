const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');
const app = express();

app.use(cors());

// Função para quebrar a criptografia da Saimo
function descriptografarSaimo(texto) {
    try {
        if (!texto || !texto.includes('---')) return texto;
        const base64Part = texto.split('---')[1] || texto;
        const decoded = Buffer.from(base64Part, 'base64').toString('utf-8');
        return decoded.split('').reverse().join('');
    } catch (e) {
        return texto;
    }
}

async function scrapeSaimoGeneric(urlPath) {
    let browser;
    try {
        browser = await puppeteer.launch({
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium', 
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
            headless: "new"
        });

        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        const capturedFragments = new Set();
        page.on('request', request => {
            const url = request.url();
            if (url.includes('pages.dev/c/')) capturedFragments.add(url);
        });

        await page.goto(`https://saimo-tv.com.br/${urlPath}`, { waitUntil: 'networkidle2', timeout: 60000 });

        await page.evaluate(async () => {
            await new Promise((resolve) => {
                let totalHeight = 0, distance = 200;
                let timer = setInterval(() => {
                    window.scrollBy(0, distance);
                    totalHeight += distance;
                    if (totalHeight >= document.body.scrollHeight) { clearInterval(timer); resolve(); }
                }, 100);
            });
        });

        let fullList = "";
        for (let fragmentUrl of capturedFragments) {
            try {
                const response = await page.goto(fragmentUrl);
                const text = await response.text();
                fullList += descriptografarSaimo(text) + "\n";
            } catch (e) {}
        }
        return fullList || "Nenhum dado capturado.";
    } catch (e) {
        throw e;
    } finally {
        if (browser) await browser.close();
    }
}

app.get('/get-lista', async (req, res) => {
    try {
        const data = await scrapeSaimoGeneric('tv');
        res.send(data);
    } catch (error) {
        res.status(500).send(`Erro: ${error.message}`);
    }
});

app.get('/get-filmes', async (req, res) => {
    try {
        const data = await scrapeSaimoGeneric('filmes');
        res.send(data);
    } catch (error) {
        res.status(500).send(`Erro: ${error.message}`);
    }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`Saimo Gateway Live on port ${PORT}`));
