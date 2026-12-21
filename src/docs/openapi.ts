import { appointmentPaths } from './openapi.paths.appointments';
import { authPaths } from './openapi.paths.auth';
import { billingPaths } from './openapi.paths.billing';
import { catalogPaths } from './openapi.paths.catalog';
import { clientPaths } from './openapi.paths.clients';
import { storePaths, superAdminStorePaths } from './openapi.paths.stores';
import { userPaths } from './openapi.paths.users';
import { coreSchemas } from './openapi.schemas';
import { catalogItemSchemas } from './openapi.schemas.catalog';
import { operationSchemas } from './openapi.schemas.ops';
import { storeSchemas } from './openapi.schemas.stores';
import { sharedParameters, sharedResponses } from './openapi.shared';

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Pedimany API',
    version: '1.0.0',
    description:
      'API versionada para gestión de citas de manicura, clientas, catálogo, tiendas, servicios realizados y pagos. Todas las rutas protegidas usan token bearer opaco obtenido en POST /api/v1/auth/login.',
  },
  servers: [{ url: '/', description: 'Mismo origen que sirve la API' }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Clients' },
    { name: 'Service Categories' },
    { name: 'Services' },
    { name: 'Appointments' },
    { name: 'Appointment Statuses' },
    { name: 'Rendered Services' },
    { name: 'Payment Catalogs' },
    { name: 'Stores' },
    { name: 'Super Admin Stores' },
  ],
  security: [{ bearerAuth: [] }],
  paths: {
    ...authPaths,
    ...userPaths,
    ...clientPaths,
    ...catalogPaths,
    ...appointmentPaths,
    ...billingPaths,
    ...storePaths,
    ...superAdminStorePaths,
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        description: 'Token bearer opaco devuelto por POST /api/v1/auth/login.',
      },
    },
    parameters: sharedParameters,
    responses: sharedResponses,
    schemas: {
      ...coreSchemas,
      ...catalogItemSchemas,
      ...operationSchemas,
      ...storeSchemas,
    },
  },
};

export type OpenApiDocument = typeof openApiDocument;
