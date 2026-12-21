import {
  badRequest,
  conflict,
  dataArrayContent,
  dataContent,
  forbidden,
  idParam,
  notFound,
  pageParams,
  paginatedContent,
  ref,
  requestBody,
  unauthorized,
} from './openapi.shared';

const categoryPaths = {
  '/api/v1/service-categories': {
    post: {
      tags: ['Service Categories'],
      summary: 'Crea una categoría de servicio',
      description: 'Solo admin. Crea una categoría compartida.',
      operationId: 'serviceCategoriesCreate',
      requestBody: requestBody(ref('CreateServiceCategoryRequest')),
      responses: {
        201: { description: 'Categoría creada.', content: dataContent('ServiceCategory') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        409: conflict,
      },
    },
    get: {
      tags: ['Service Categories'],
      summary: 'Lista categorías de servicio',
      description: 'Categorías compartidas. Staff puede filtrar inactivas; client solo ve activas.',
      operationId: 'serviceCategoriesList',
      parameters: [
        { name: 'search', in: 'query', schema: { type: 'string', maxLength: 150 } },
        { name: 'active', in: 'query', schema: { type: 'boolean' } },
        ...pageParams,
      ],
      responses: {
        200: {
          description: 'Lista paginada de categorías.',
          content: paginatedContent('ServiceCategory'),
        },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/service-categories/{id}': {
    get: {
      tags: ['Service Categories'],
      summary: 'Obtiene una categoría',
      operationId: 'serviceCategoriesGet',
      parameters: [idParam],
      responses: {
        200: { description: 'Categoría encontrada.', content: dataContent('ServiceCategory') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
    patch: {
      tags: ['Service Categories'],
      summary: 'Actualiza una categoría',
      description: 'Solo admin. Permite cambiar name o active.',
      operationId: 'serviceCategoriesUpdate',
      parameters: [idParam],
      requestBody: requestBody(ref('UpdateServiceCategoryRequest')),
      responses: {
        200: { description: 'Categoría actualizada.', content: dataContent('ServiceCategory') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
    delete: {
      tags: ['Service Categories'],
      summary: 'Desactiva una categoría',
      description: 'Solo admin. Baja lógica con active=false.',
      operationId: 'serviceCategoriesDeactivate',
      parameters: [idParam],
      responses: {
        200: { description: 'Categoría desactivada.', content: dataContent('ServiceCategory') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
  },
};

const servicePaths = {
  '/api/v1/services': {
    post: {
      tags: ['Services'],
      summary: 'Crea un servicio',
      description:
        'Admin global o manicurista de su tienda. storeId es opcional cuando el actor tiene tienda asignada. Precio en centavos y duración en minutos.',
      operationId: 'servicesCreate',
      requestBody: requestBody(ref('CreateServiceRequest')),
      responses: {
        201: { description: 'Servicio creado.', content: dataContent('Service') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        409: conflict,
      },
    },
    get: {
      tags: ['Services'],
      summary: 'Lista servicios',
      description:
        'Admin global, manicurista su tienda y client solo servicios activos. Filtros: storeId/store_id, categoryId/category_id, search/q, active.',
      operationId: 'servicesList',
      parameters: [
        { name: 'storeId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'categoryId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'search', in: 'query', schema: { type: 'string', maxLength: 150 } },
        { name: 'active', in: 'query', schema: { type: 'boolean' } },
        ...pageParams,
      ],
      responses: {
        200: { description: 'Lista paginada de servicios.', content: paginatedContent('Service') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/services/{id}': {
    get: {
      tags: ['Services'],
      summary: 'Obtiene un servicio',
      operationId: 'servicesGet',
      parameters: [idParam],
      responses: {
        200: { description: 'Servicio encontrado.', content: dataContent('Service') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
    patch: {
      tags: ['Services'],
      summary: 'Actualiza un servicio',
      description: 'Admin global o manicurista de su tienda. Permite editar catálogo y active.',
      operationId: 'servicesUpdate',
      parameters: [idParam],
      requestBody: requestBody(ref('UpdateServiceRequest')),
      responses: {
        200: { description: 'Servicio actualizado.', content: dataContent('Service') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
    delete: {
      tags: ['Services'],
      summary: 'Desactiva un servicio',
      description: 'Admin global o manicurista de su tienda. Baja lógica con active=false.',
      operationId: 'servicesDeactivate',
      parameters: [idParam],
      responses: {
        200: { description: 'Servicio desactivado.', content: dataContent('Service') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
  },
};

const statusCatalogPaths = {
  '/api/v1/appointment-statuses': {
    get: {
      tags: ['Appointment Statuses'],
      summary: 'Lista estados de cita',
      description: 'Catálogo de solo lectura para actores autenticados.',
      operationId: 'appointmentStatusesList',
      responses: {
        200: { description: 'Estados de cita.', content: dataArrayContent('AppointmentStatus') },
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/payment-statuses': {
    get: {
      tags: ['Payment Catalogs'],
      summary: 'Lista estados de pago',
      description: 'Catálogo de solo lectura para actores con rol de facturación.',
      operationId: 'paymentStatusesList',
      responses: {
        200: {
          description: 'Estados de pago.',
          content: dataArrayContent('PaymentStatusCatalogItem'),
        },
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/payment-methods': {
    get: {
      tags: ['Payment Catalogs'],
      summary: 'Lista métodos de pago',
      description: 'Catálogo de solo lectura para actores con rol de facturación.',
      operationId: 'paymentMethodsList',
      responses: {
        200: {
          description: 'Métodos de pago.',
          content: dataArrayContent('PaymentMethodCatalogItem'),
        },
        401: unauthorized,
        403: forbidden,
      },
    },
  },
};

export const catalogPaths = { ...categoryPaths, ...servicePaths, ...statusCatalogPaths };
