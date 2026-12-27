const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');
const fs = require('fs');
const app = express();
app.use(cors());

const CACHE_FILE = './cache_lista.txt';
const CACHE_TIME = 60 * 60 * 1000; // 1 hora

function descriptografarSaimo(texto) {
    try {
        if (!texto || !texto.includes('---')) return texto;
        const base64Part = texto.split('---')[1] || texto;
        const decoded = Buffer.from(base64Part, 'base64').toString('utf-8');
        return decoded.split('').reverse().join('');
    } catch (e) { return texto; }
}

async function captureSaimo(path) {
    let browser;
    try {
        browser = await puppeteer.launch({
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium',
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-blink-features=AutomationControlled'],
            headless: "new"
        });
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        // Bloqueia imagens e CSS para carregar instantaneamente
        await page.setRequestInterception(true);
        page.on('request', request => {
            if (['image', 'stylesheet', 'font'].includes(request.resourceType())) request.abort();
            else request.continue();
        });

        const links = new Set();
        page.on('request', req => {
            const url = req.url();
            if (url.includes('.pages.dev/c/') || url.includes('mix-canais')) links.add(url);
        });

        await page.goto(`https://saimo-tv.com.br/${path}`, { waitUntil: 'networkidle2', timeout: 60000 });
        await page.evaluate(() => window.scrollBy(0, 500));
        await new Promise(r => setTimeout(r, 3000));

        let finalData = "";
        for (let link of links) {
            const res = await page.goto(link);
            const text = await res.text();
            finalData += descriptografarSaimo(text) + "\n";
        }
        return finalData || "Nenhum dado capturado.";
    } finally { if (browser) await browser.close(); }
}

app.get('/get-lista', async (req, res) => {
    try {
        // Verifica se existe cache válido
        if (fs.existsSync(CACHE_FILE)) {
            const stats = fs.statSync(CACHE_FILE);
            if (Date.now() - stats.mtimeMs < CACHE_TIME) {
                return res.send(fs.readFileSync(CACHE_FILE, 'utf8'));
            }
        }
        // Se não tem cache, captura e salva
        const data = await captureSaimo('tv');
        fs.writeFileSync(CACHE_FILE, data);
        res.send(data);
    } catch (e) { res.status(500).send(e.message); }
});

app.get('/get-filmes', async (req, res) => {
    try {
        const data = await captureSaimo('filmes');
        res.send(data);
    } catch (e) { res.status(500).send(e.message); }
});

app.listen(10000, () => console.log("Server Ready with Cache"));
