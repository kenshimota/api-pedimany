/**
 * Builds an OpenAPI schema reference by component schema name.
 *
 * @param name - Schema name registered under components.schemas.
 * @returns OpenAPI reference object.
 */
export function ref(name: string): { $ref: string } {
  return { $ref: `#/components/schemas/${name}` };
}

/**
 * Builds a JSON request/response content map for the given schema.
 *
 * @param schema - OpenAPI schema or reference.
 * @returns Content object keyed by application/json.
 */
export function jsonContent(schema: unknown): { 'application/json': { schema: unknown } } {
  return { 'application/json': { schema } };
}

/**
 * Builds a JSON response body for an object wrapped in `{ data }`.
 *
 * @param schemaName - Schema name of the data payload.
 * @returns Content object keyed by application/json.
 */
export function dataContent(schemaName: string): { 'application/json': { schema: unknown } } {
  return jsonContent({
    type: 'object',
    required: ['data'],
    properties: { data: ref(schemaName) },
  });
}

/**
 * Builds a JSON response body for an array wrapped in `{ data }`.
 *
 * @param schemaName - Schema name of each array item.
 * @returns Content object keyed by application/json.
 */
export function dataArrayContent(schemaName: string): { 'application/json': { schema: unknown } } {
  return jsonContent({
    type: 'object',
    required: ['data'],
    properties: { data: { type: 'array', items: ref(schemaName) } },
  });
}

/**
 * Builds a JSON response body for a paginated list of the given schema.
 *
 * @param schemaName - Schema name of each list item.
 * @returns Content object keyed by application/json.
 */
export function paginatedContent(schemaName: string): { 'application/json': { schema: unknown } } {
  return jsonContent({
    type: 'object',
    required: ['data', 'pagination'],
    properties: {
      data: { type: 'array', items: ref(schemaName) },
      pagination: ref('Pagination'),
    },
  });
}

/**
 * Builds a JSON request body definition for the given schema.
 *
 * @param schema - OpenAPI schema or reference.
 * @param required - Whether the request body is required.
 * @returns OpenAPI requestBody object.
 */
export function requestBody(
  schema: unknown,
  required = true,
): { required: boolean; content: { 'application/json': { schema: unknown } } } {
  return { required, content: jsonContent(schema) };
}

export const bearerSecurity = [{ bearerAuth: [] }];
export const publicSecurity: never[] = [];

export const sharedParameters = {
  Id: {
    name: 'id',
    in: 'path',
    required: true,
    description: 'Identificador numérico positivo del recurso.',
    schema: { type: 'integer', minimum: 1 },
  },
  Page: {
    name: 'page',
    in: 'query',
    description: 'Número de página (por defecto 1, máximo 10000).',
    schema: { type: 'integer', minimum: 1, maximum: 10000, default: 1 },
  },
  PageSize: {
    name: 'pageSize',
    in: 'query',
    description: 'Elementos por página (por defecto 20, máximo 100). Alias: page_size.',
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
  },
};

const errorContent = jsonContent(ref('ErrorResponse'));

export const sharedResponses = {
  BadRequest: { description: 'Solicitud inválida o validación fallida.', content: errorContent },
  Unauthorized: {
    description: 'Sesión ausente, inválida, expirada o revocada.',
    content: errorContent,
  },
  Forbidden: {
    description: 'El actor no tiene permisos para esta operación.',
    content: errorContent,
  },
  NotFound: {
    description: 'Recurso inexistente o fuera del alcance del actor.',
    content: errorContent,
  },
  Conflict: { description: 'Conflicto con el estado actual del recurso.', content: errorContent },
  TooManyRequests: {
    description: 'Demasiados intentos. Revisa el encabezado Retry-After.',
    headers: {
      'Retry-After': {
        description: 'Segundos de espera antes de reintentar.',
        schema: { type: 'integer' },
      },
    },
    content: errorContent,
  },
};

export const idParam = { $ref: '#/components/parameters/Id' };
export const pageParams = [
  { $ref: '#/components/parameters/Page' },
  { $ref: '#/components/parameters/PageSize' },
];
export const badRequest = { $ref: '#/components/responses/BadRequest' };
export const unauthorized = { $ref: '#/components/responses/Unauthorized' };
export const forbidden = { $ref: '#/components/responses/Forbidden' };
export const notFound = { $ref: '#/components/responses/NotFound' };
export const conflict = { $ref: '#/components/responses/Conflict' };
export const tooManyRequests = { $ref: '#/components/responses/TooManyRequests' };
