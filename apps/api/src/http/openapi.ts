import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import {
  jsonSchemaTransform,
  jsonSchemaTransformObject,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';

/** Versión del contrato `/v1`: cambia con el contrato, no con cada despliegue. */
export const VERSION_DEL_CONTRATO = '1.0.0';

/**
 * Carpeta de swagger-ui-dist. Se resuelve por su `package.json` para no ejecutar el `index.js` del
 * paquete, que cargaría en la API el bundle de Swagger UI pensado para el navegador.
 */
const CARPETA_SWAGGER_UI = dirname(
  fileURLToPath(import.meta.resolve('swagger-ui-dist/package.json')),
);

/**
 * Valida y serializa con los esquemas Zod de `packages/contracts` y genera desde ellos el
 * documento OpenAPI, publicado en `/docs` (Swagger UI) y `/docs/json`.
 */
export async function registrarOpenApi(app: FastifyInstance): Promise<void> {
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'Plataforma GIS de alerta temprana — API',
        description:
          'Reportes georreferenciados de incidentes urbanos en La Paz y El Alto. ' +
          'Los errores siguen RFC 7807 (`application/problem+json`).',
        version: VERSION_DEL_CONTRATO,
      },
      servers: [],
      components: {
        securitySchemes: {
          bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
    transform: jsonSchemaTransform,
    transformObject: jsonSchemaTransformObject,
  });
  // La interfaz se sirve desde swagger-ui-dist y no desde la copia que trae @fastify/swagger-ui: esa
  // copia se actualiza tarde y llevaba un DOMPurify vulnerable que hacía fallar ZAP (RNF-13).
  await app.register(swaggerUi, {
    routePrefix: '/docs',
    staticCSP: true,
    baseDir: CARPETA_SWAGGER_UI,
  });
}
