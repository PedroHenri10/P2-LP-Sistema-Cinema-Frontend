import test from 'node:test';
import assert from 'node:assert/strict';

const frontendUrl = process.env.FRONTEND_BASE_URL || 'http://127.0.0.1:5500';
const apiUrl = process.env.API_BASE_URL || 'http://localhost:3000';

async function get(url) {
    let lastError;
    for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
            const response = await fetch(url);
            return response;
        } catch (error) {
            lastError = error;
            await new Promise(resolve => setTimeout(resolve, 250));
        }
    }
    throw lastError;
}

test('frontend serves the application shell and its assets', async () => {
    const page = await get(`${frontendUrl}/`);
    const html = await page.text();

    assert.equal(page.status, 200);
    assert.match(html, /CineManager/);
    assert.match(html, /app\.js/);

    const script = await get(`${frontendUrl}/app.js`);
    const stylesheet = await get(`${frontendUrl}/style.css`);
    assert.equal(script.status, 200);
    assert.equal(stylesheet.status, 200);
});

test('frontend can reach the API health endpoint', async () => {
    const response = await get(`${apiUrl}/`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body, { msg: 'API Cinema Rodando!' });
});

test('API data required by the frontend is available', async () => {
    const responses = await Promise.all([
        get(`${apiUrl}/filmes`),
        get(`${apiUrl}/salas`),
        get(`${apiUrl}/sessoes/search`),
        get(`${apiUrl}/vendas`)
    ]);

    for (const response of responses) {
        assert.equal(response.status, 200);
        assert.ok(Array.isArray(await response.json()));
    }
});
