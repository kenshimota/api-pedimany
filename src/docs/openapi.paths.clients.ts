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

export const clientPaths = {
  '/api/v1/clients': {
    post: {
      tags: ['Clients'],
      summary: 'Crea una clienta',
      description:
        'Crea una ficha de clienta en una tienda. Admins pueden indicar storeId; manicuristas usan su propia tienda. Valida teléfono, email y notas.',
      operationId: 'clientsCreate',
      requestBody: requestBody(ref('CreateClientRequest')),
      responses: {
        201: { description: 'Clienta creada.', content: dataContent('ClientDetail') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        409: conflict,
      },
    },
    get: {
      tags: ['Clients'],
      summary: 'Lista clientas',
      description:
        'Lista con alcance por rol: admin global, manicurista su tienda y client solo sus fichas vinculadas. Filtros: search/q, storeId/store_id, active.',
      operationId: 'clientsList',
      parameters: [
        { name: 'storeId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'search', in: 'query', schema: { type: 'string', maxLength: 150 } },
        { name: 'active', in: 'query', schema: { type: 'boolean' } },
        ...pageParams,
      ],
      responses: {
        200: { description: 'Lista paginada de clientas.', content: paginatedContent('Client') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/clients/{id}': {
    get: {
      tags: ['Clients'],
      summary: 'Obtiene detalle de una clienta',
      description:
        'Devuelve la ficha con userLinks. Las notas internas se enmascaran como null cuando el actor no puede verlas.',
      operationId: 'clientsGet',
      parameters: [idParam],
      responses: {
        200: { description: 'Detalle de la clienta.', content: dataContent('ClientDetail') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
    patch: {
      tags: ['Clients'],
      summary: 'Actualiza una clienta',
      description:
        'Actualiza nombre, teléfono, email o notas. La modificación de notas solo está permitida a admin o manicurista de la tienda.',
      operationId: 'clientsUpdate',
      parameters: [idParam],
      requestBody: requestBody(ref('UpdateClientRequest')),
      responses: {
        200: { description: 'Clienta actualizada.', content: dataContent('ClientDetail') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
    delete: {
      tags: ['Clients'],
      summary: 'Desactiva lógicamente una clienta',
      description:
        'Marca active=false conservando la ficha y su historial. No está permitido para clientas.',
      operationId: 'clientsDeactivate',
      parameters: [idParam],
      responses: {
        200: { description: 'Clienta desactivada.', content: dataContent('ClientDetail') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
  },
};
