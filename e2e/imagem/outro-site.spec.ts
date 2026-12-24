import { expect, test } from '@playwright/test';
import { rawRequest } from '../support/raw-http';

// Projeto `imagem` (T-343, D-15): o Nginx só repassa para a API o pedido que vem do próprio app. O navegador diz de onde
// ele veio no `Sec-Fetch-Site`; quem não é navegador não manda o cabeçalho e continua passando.

const API_PATHS = ['/api', '/api/Assets', '/api/x.json', '/health'];

for (const site of ['cross-site', 'same-site']) {
  for (const path of API_PATHS) {
    test(`T-343 recusa GET ${path} com Sec-Fetch-Site ${site}, sem chamar a API`, async () => {
      // Act
      const response = await rawRequest({ path, headers: { 'Sec-Fetch-Site': site } });

      // Assert: o envelope e o "Healthy" só vêm da API.
      expect(response.status).toBe(403);
      expect(response.body).not.toContain('statusCode');
      expect(response.body).not.toContain('Healthy');
    });
  }

  test(`T-343 recusa POST com Sec-Fetch-Site ${site}, sem chamar a API`, async () => {
    // Act
    const response = await rawRequest({
      method: 'POST',
      path: '/api/Assets',
      headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': site },
      body: '{',
    });

    // Assert
    expect(response.status).toBe(403);
    expect(response.body).not.toContain('statusCode');
  });

  test(`T-343 com Sec-Fetch-Site ${site}, o app continua abrindo`, async () => {
    // Act
    const response = await rawRequest({ path: '/inicio', headers: { 'Sec-Fetch-Site': site } });

    // Assert
    expect(response.status).toBe(200);
    expect(response.body).toContain('<rf-root');
  });
}

for (const site of ['same-origin', 'none', undefined]) {
  test(`T-343 com Sec-Fetch-Site ${site ?? 'ausente'}, GET e POST chegam à API`, async () => {
    // Arrange
    const fetchSite = site === undefined ? {} : { 'Sec-Fetch-Site': site };

    // Act
    const read = await rawRequest({ path: '/api/Assets', headers: fetchSite });
    const health = await rawRequest({ path: '/health', headers: fetchSite });
    const write = await rawRequest({
      method: 'POST',
      path: '/api/Assets',
      headers: { 'Content-Type': 'application/json', ...fetchSite },
      body: '{',
    });

    // Assert: o corpo inválido é recusado pela API, com o envelope dela.
    expect(read.status).toBe(200);
    expect(health.body).toBe('Healthy');
    expect(write.status).toBe(400);
    expect(JSON.parse(write.body)).toMatchObject({ statusCode: 400, success: false });
  });
}
