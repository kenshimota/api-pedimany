import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from './openapi';

/**
 * Builds the public router that serves the OpenAPI JSON document and Swagger UI.
 *
 * Mounted under `/api`, exposing `/api/docs.json` and `/api/docs`.
 *
 * @returns Express router with documentation endpoints.
 */
export function createDocsRouter(): Router {
  const router = Router();

  router.get('/docs.json', (_req, res) => {
    res.json(openApiDocument);
  });

  router.use(
    '/docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
      customSiteTitle: 'Pedimany API Docs',
      swaggerOptions: { persistAuthorization: true },
    }),
  );

  return router;
}
