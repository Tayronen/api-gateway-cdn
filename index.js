const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');
const app = express();

app.use(cors());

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
            args: [
                '--no-sandbox', 
                '--disable-setuid-sandbox', 
                '--disable-dev-shm-usage', 
                '--disable-gpu',
                '--disable-blink-features=AutomationControlled' // Remove a marca de que é um robô
            ],
            headless: "new"
        });

        const page = await browser.newPage();
        
        // Simula um celular Android real para enganar o site
        await page.setUserAgent('Mozilla/5.0 (Linux; Android 13; SM-S901B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36');
        await page.setViewport({ width: 360, height: 800 });

        const capturedFragments = new Set();
        
        // Captura qualquer requisição que pareça ser de lista
        page.on('request', request => {
            const url = request.url();
            if (url.includes('.pages.dev/c/') || url.includes('mix-canais') || url.includes('mix-filmes')) {
                capturedFragments.add(url);
            }
        });

        // 1. Tenta entrar no site
        await page.goto(`https://saimo-tv.com.br/${urlPath}`, { 
            waitUntil: 'networkidle2', 
            timeout: 90000 
        });

        // 2. Simula interações humanas para "acordar" a lista
        await page.evaluate(async () => {
            await new Promise((resolve) => {
                let totalHeight = 0, distance = 300;
                let timer = setInterval(() => {
                    window.scrollBy(0, distance);
                    totalHeight += distance;
                    if (totalHeight >= document.body.scrollHeight) { 
                        clearInterval(timer); 
                        resolve(); 
                    }
                }, 2}, 200);
            });
        });

        // Espera extra para garantir que requisições assíncronas terminem
        await new Promise(r => setTimeout(r, 5000));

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
