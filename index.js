const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');
const app = express();

app.use(cors());

app.get('/get-lista', async (req, res) => {
    const targetUrl = req.query.url || 'https://saimo-tv.com.br/home';
    
    let browser;
    try {
        // Abre o navegador invisível com configurações de bypass
        browser = await puppeteer.launch({
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
        });
        
        const page = await browser.newPage();
        
        // Fingir que é um navegador real para não ser bloqueado
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        // Vai até o site e espera a página carregar completamente
        await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 60000 });
        
        // Captura o conteúdo da página (o que já foi descriptografado pelo site)
        const content = await page.evaluate(() => {
            return document.body.innerText; // Pega o texto final da página
        });

        res.send(content);
    } catch (error) {
        console.error(error);
        res.status(500).send('Erro ao capturar sinal: ' + error.message);
    } finally {
        if (browser) await browser.close();
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Espião rodando na porta ${PORT}`));
