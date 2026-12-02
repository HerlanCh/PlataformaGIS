import Fastify from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registrarOpenApi } from './openapi.js';

/** Primera versión de DOMPurify sin avisos altos ni críticos en retire.js, la base que usa ZAP. */
const DOMPURIFY_SEGURO = [3, 4, 17];

function noEsMenor(version: readonly number[], minima: readonly number[]): boolean {
  for (const [i, parte] of minima.entries()) {
    const actual = version[i] ?? 0;
    if (actual !== parte) return actual > parte;
  }
  return true;
}

describe('Swagger UI en /docs (RNF-13)', () => {
  const app = Fastify();

  beforeAll(async () => {
    await registrarOpenApi(app);
    await app.ready();
  });

  afterAll(() => app.close());

  it('RNF-13: sirve un DOMPurify sin vulnerabilidades altas conocidas', async () => {
    const respuesta = await app.inject({ method: 'GET', url: '/docs/static/swagger-ui-bundle.js' });

    expect(respuesta.statusCode).toBe(200);
    const version = /DOMPurify\.version="([\d.]+)"/.exec(respuesta.body)?.[1];
    expect(version).toBeDefined();
    expect(
      noEsMenor(version!.split('.').map(Number), DOMPURIFY_SEGURO),
      `DOMPurify ${version}`,
    ).toBe(true);
  });

  it('la página de /docs y todos sus recursos cargan, con el documento OpenAPI de la API', async () => {
    const pagina = await app.inject({ method: 'GET', url: '/docs/' });
    const recursos = [...pagina.body.matchAll(/(?:src|href)="\.\/(static\/[^"]+)"/g)].map(
      (m) => m[1],
    );
    const iniciador = await app.inject({
      method: 'GET',
      url: '/docs/static/swagger-initializer.js',
    });

    expect(pagina.statusCode).toBe(200);
    expect(recursos).toContain('static/swagger-ui-bundle.js');
    for (const recurso of recursos) {
      const respuesta = await app.inject({ method: 'GET', url: `/docs/${recurso}` });
      expect(respuesta.statusCode, recurso).toBe(200);
    }
    // El iniciador es el del plugin (apunta a /docs/json), no el de ejemplo de swagger-ui-dist.
    expect(iniciador.body).not.toContain('petstore');
  });
});
