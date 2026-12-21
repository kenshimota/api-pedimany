import {
  badRequest,
  conflict,
  dataArrayContent,
  dataContent,
  forbidden,
  idParam,
  jsonContent,
  notFound,
  pageParams,
  paginatedContent,
  ref,
  requestBody,
  unauthorized,
} from './openapi.shared';

const storeListContent = jsonContent({
  type: 'object',
  required: ['data', 'pagination'],
  properties: {
    data: {
      type: 'array',
      items: { oneOf: [ref('Store'), ref('StorePublic')] },
    },
    pagination: ref('Pagination'),
  },
});

const storeDetailContent = jsonContent({
  type: 'object',
  required: ['data'],
  properties: {
    data: { oneOf: [ref('StoreDetail'), ref('StorePublicDetail')] },
  },
});

export const storePaths = {
  '/api/v1/health': {
    get: {
      tags: ['Health'],
      summary: 'Comprueba salud de la API y PostgreSQL',
      operationId: 'healthCheck',
      security: [],
      responses: {
        200: {
          description: 'Servicio operativo y base conectada.',
          content: jsonContent(ref('HealthResponse')),
        },
        503: {
          description: 'Servicio degradado y base desconectada.',
          content: jsonContent(ref('HealthResponse')),
        },
      },
    },
  },
  '/api/v1/stores': {
    post: {
      tags: ['Stores'],
      summary: 'Crea una tienda',
      description:
        'Solo admin. Toda tienda nace unverified con verifiedAt/verifiedByUserId nulos. Rechaza campos de verificación con 403.',
      operationId: 'storesCreate',
      requestBody: requestBody(ref('CreateStoreRequest')),
      responses: {
        201: { description: 'Tienda creada.', content: dataContent('Store') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        409: conflict,
      },
    },
    get: {
      tags: ['Stores'],
      summary: 'Lista tiendas',
      description:
        'Admin ve todas las tiendas con campos completos; otros roles solo tiendas activas con campos públicos. Filtros: search/q, active.',
      operationId: 'storesList',
      parameters: [
        { name: 'search', in: 'query', schema: { type: 'string', maxLength: 150 } },
        { name: 'active', in: 'query', schema: { type: 'boolean' } },
        ...pageParams,
      ],
      responses: {
        200: { description: 'Lista paginada de tiendas.', content: storeListContent },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/stores/{id}': {
    get: {
      tags: ['Stores'],
      summary: 'Obtiene detalle de una tienda',
      description:
        'Incluye manicuristas activas y servicios activos de la tienda. No-admin recibe 404 para tiendas inactivas y solo campos públicos.',
      operationId: 'storesGet',
      parameters: [idParam],
      responses: {
        200: { description: 'Detalle de la tienda.', content: storeDetailContent },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
    patch: {
      tags: ['Stores'],
      summary: 'Actualiza una tienda',
      description:
        'Solo admin. Permite name, address, phone y active. Rechaza campos de verificación con 403.',
      operationId: 'storesUpdate',
      parameters: [idParam],
      requestBody: requestBody(ref('UpdateStoreRequest')),
      responses: {
        200: { description: 'Tienda actualizada.', content: dataContent('Store') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
    delete: {
      tags: ['Stores'],
      summary: 'Desactiva una tienda',
      description: 'Solo admin. Baja lógica con active=false.',
      operationId: 'storesDeactivate',
      parameters: [idParam],
      responses: {
        200: { description: 'Tienda desactivada.', content: dataContent('Store') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
  },
  '/api/v1/stores/{id}/manicurists': {
    get: {
      tags: ['Stores'],
      summary: 'Lista manicuristas activas de una tienda',
      operationId: 'storesListManicurists',
      parameters: [idParam],
      responses: {
        200: {
          description: 'Manicuristas activas.',
          content: dataArrayContent('StoreManicuristSummary'),
        },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
  },
  '/api/v1/stores/{id}/services': {
    get: {
      tags: ['Stores'],
      summary: 'Lista servicios activos de una tienda',
      operationId: 'storesListServices',
      parameters: [idParam],
      responses: {
        200: { description: 'Servicios activos.', content: dataArrayContent('Service') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
  },
};

export const superAdminStorePaths = {
  '/api/v1/super-admin/stores': {
    get: {
      tags: ['Super Admin Stores'],
      summary: 'Lista todas las tiendas para super_admin',
      description:
        'Solo super_admin activo. Filtros: verificationStatus/verification_status (verified/unverified), active, search/q.',
      operationId: 'superAdminStoresList',
      parameters: [
        {
          name: 'verificationStatus',
          in: 'query',
          schema: { type: 'string', enum: ['unverified', 'verified'] },
        },
        { name: 'active', in: 'query', schema: { type: 'boolean' } },
        { name: 'search', in: 'query', schema: { type: 'string', maxLength: 150 } },
        ...pageParams,
      ],
      responses: {
        200: {
          description: 'Lista paginada de tiendas con verificación.',
          content: paginatedContent('Store'),
        },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/super-admin/stores/{id}': {
    get: {
      tags: ['Super Admin Stores'],
      summary: 'Detalle de tienda con historial de verificación',
      operationId: 'superAdminStoresGet',
      parameters: [idParam],
      responses: {
        200: {
          description: 'Detalle con verificationEvents.',
          content: dataContent('SuperAdminStoreDetail'),
        },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
  },
  '/api/v1/super-admin/stores/{id}/verification': {
    patch: {
      tags: ['Super Admin Stores'],
      summary: 'Verifica o desverifica una tienda',
      description:
        'Transacción con bloqueo de fila y evento de auditoría. Es idempotente si repite el estado actual (no cambia notas ni agrega eventos). Verificar registra verifiedAt y verifiedByUserId; desverificar los limpia conservando historial.',
      operationId: 'superAdminStoresUpdateVerification',
      parameters: [idParam],
      requestBody: requestBody(ref('VerificationUpdateRequest')),
      responses: {
        200: { description: 'Tienda con verificación actualizada.', content: dataContent('Store') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
  },
};
