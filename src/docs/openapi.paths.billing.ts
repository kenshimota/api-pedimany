import {
  badRequest,
  conflict,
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

export const billingPaths = {
  '/api/v1/rendered-services': {
    post: {
      tags: ['Rendered Services'],
      summary: 'Emite un servicio realizado',
      description:
        'Toma el precio del catálogo como snapshot inmutable y permite un pago inicial opcional en la misma transacción. Rechaza priceCents explícito y sobrepagos.',
      operationId: 'renderedServicesCreate',
      requestBody: requestBody(ref('CreateRenderedServiceRequest')),
      responses: {
        201: { description: 'Servicio emitido.', content: dataContent('RenderedServiceDetail') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        409: conflict,
      },
    },
    get: {
      tags: ['Rendered Services'],
      summary: 'Lista servicios realizados',
      description:
        'Alcance por rol y tienda. Filtros: storeId/store_id, clientId/client_id, appointmentId/appointment_id, serviceId/service_id, paymentStatusId o statusId, status, date o from/to, unpaid/pending, search/q. search solo para admin o manicurista con alcance de su tienda.',
      operationId: 'renderedServicesList',
      parameters: [
        { name: 'storeId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'clientId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'appointmentId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'serviceId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'paymentStatusId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        {
          name: 'status',
          in: 'query',
          schema: { type: 'string', enum: ['unpaid', 'partial', 'paid'] },
        },
        { name: 'date', in: 'query', schema: { type: 'string', format: 'date' } },
        { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
        { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
        { name: 'unpaid', in: 'query', schema: { type: 'boolean' } },
        { name: 'pending', in: 'query', schema: { type: 'boolean' } },
        { name: 'search', in: 'query', schema: { type: 'string', maxLength: 150 } },
        ...pageParams,
      ],
      responses: {
        200: {
          description: 'Lista paginada de servicios emitidos.',
          content: paginatedContent('RenderedService'),
        },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/rendered-services/{id}': {
    get: {
      tags: ['Rendered Services'],
      summary: 'Obtiene un servicio realizado',
      description:
        'Incluye pagos aplicados ordenados. Las notas se enmascaran como null si la tienda no es gestionable por el actor. Fuera de alcance responde 404.',
      operationId: 'renderedServicesGet',
      parameters: [idParam],
      responses: {
        200: {
          description: 'Detalle del servicio emitido.',
          content: dataContent('RenderedServiceDetail'),
        },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
  },
  '/api/v1/rendered-services/{id}/payments': {
    get: {
      tags: ['Rendered Services'],
      summary: 'Lista los pagos de un servicio realizado',
      description: 'Pagos ordenados por fecha con paginación y alcance por rol/tienda/clientIds.',
      operationId: 'renderedServicesListPayments',
      parameters: [idParam, ...pageParams],
      responses: {
        200: { description: 'Lista paginada de pagos.', content: paginatedContent('Payment') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
    post: {
      tags: ['Rendered Services'],
      summary: 'Registra un pago',
      description:
        'Staff con acceso a la tienda. Registra un pago parcial o total en transacción con bloqueo de fila y rechaza sobrepagos con 409 PAYMENT_EXCEEDS_BALANCE.',
      operationId: 'renderedServicesRegisterPayment',
      parameters: [idParam],
      requestBody: requestBody(ref('RegisterPaymentRequest')),
      responses: {
        201: { description: 'Pago registrado.', content: dataContent('RegisterPaymentResult') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
  },
};
