const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');
const app = express();

app.use(cors());

async function scrapeSaimoGeneric(urlPath) {
    let browser;
    try {
        browser = await puppeteer.launch({
            executablePath: '/usr/bin/chromium', 
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
            headless: "new"
        });

        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        const capturedFragments = new Set();

        // Captura os links de fragmentos (.pages.dev/c/...) enquanto o site carrega
        page.on('request', request => {
            const url = request.url();
            if (url.includes('mix-canais.pages.dev/c/') || url.includes('mix-filmes.pages.dev/c/')) {
                capturedFragments.add(url);
            }
        });

        // Entra na página (TV ou Filmes)
        await page.goto(`https://saimo-tv.com.br/${urlPath}`, { waitUntil: 'networkidle2', timeout: 60000 });

        // Rola a página para forçar o carregamento de todos os fragmentos
        await page.evaluate(async () => {
            await new Promise((resolve) => {
                let totalHeight = 0;
                let distance = 200;
                let timer = setInterval(() => {
                    let scrollHeight = document.body.scrollHeight;
                    window.scrollBy(0, distance);
                    totalHeight += distance;
                    if (totalHeight >= scrollHeight) {
                        clearInterval(timer);
                        resolve();
                    }
                }, 100);
            });
        });

        await new Promise(r => setTimeout(r, 3000));

        // Baixa cada fragmento e monta a lista final
        let fullList = "";
        for (let fragmentUrl of capturedFragments) {
            try {
                const response = await page.goto(fragmentUrl);
                const text = await response.text();
                fullList += text + "\n";
            } catch (e) {
                console.error(`Erro no fragmento: ${fragmentUrl}`);
            }
        }

        return fullList || "Nenhum dado capturado.";

    } catch (e) {
        console.error("Erro no Scraper:", e.message);
        throw e;
    } finally {
        if (browser) await browser.close();
    }
}

app.get('/get-lista', async (req, res) => {
    try {
        const data = await scrapeSaimoGeneric('tv');
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.send(data);
    } catch (error) {
        res.status(500).send(`Erro Crítico: ${error.message}`);
    }
});

app.get('/get-filmes', async (req, res) => {
    try {
        const data = await scrapeSaimoGeneric('filmes');
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.send(data);
    } catch (error) {
        res.status(500).send(`Erro Crítico: ${error.message}`);
    }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
    console.log(`Espião Saimo v3 (TV & Filmes) rodando na porta ${PORT}...`);
});
