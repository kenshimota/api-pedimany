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

export const userPaths = {
  '/api/v1/users': {
    post: {
      tags: ['Users'],
      summary: 'Crea un usuario',
      description:
        'Solo admin. Crea un usuario con roles múltiples, tienda opcional y vínculos user_clients. super_admin no es asignable por la API.',
      operationId: 'usersCreate',
      requestBody: requestBody(ref('CreateUserRequest')),
      responses: {
        201: { description: 'Usuario creado.', content: dataContent('UserDetail') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        409: conflict,
      },
    },
    get: {
      tags: ['Users'],
      summary: 'Lista usuarios',
      description:
        'Solo admin. Excluye usuarios super_admin. Admins con tienda solo ven su tienda. Filtros: search/q, role, storeId/store_id, active.',
      operationId: 'usersList',
      parameters: [
        { name: 'search', in: 'query', schema: { type: 'string', maxLength: 150 } },
        { name: 'role', in: 'query', schema: { type: 'string', maxLength: 50 } },
        { name: 'storeId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'active', in: 'query', schema: { type: 'boolean' } },
        ...pageParams,
      ],
      responses: {
        200: { description: 'Lista paginada de usuarios.', content: paginatedContent('User') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/users/{id}': {
    get: {
      tags: ['Users'],
      summary: 'Obtiene detalle de un usuario',
      description: 'Solo admin. Incluye roles y vínculos userClients sin credenciales.',
      operationId: 'usersGet',
      parameters: [idParam],
      responses: {
        200: { description: 'Detalle del usuario.', content: dataContent('UserDetail') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
    patch: {
      tags: ['Users'],
      summary: 'Actualiza un usuario',
      description:
        'Solo admin. Permite cambiar nombre, email, contraseña, roles, tienda o vínculos. No permite auto-cambio de roles/tienda. Al cambiar contraseña revoca sesiones.',
      operationId: 'usersUpdate',
      parameters: [idParam],
      requestBody: requestBody(ref('UpdateUserRequest')),
      responses: {
        200: { description: 'Usuario actualizado.', content: dataContent('UserDetail') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
    delete: {
      tags: ['Users'],
      summary: 'Desactiva lógicamente un usuario',
      description:
        'Solo admin. Marca active=false, revoca sesiones y bloquea si tiene citas futuras activas. No elimina la fila.',
      operationId: 'usersDeactivate',
      parameters: [idParam],
      responses: {
        200: { description: 'Usuario desactivado.', content: dataContent('UserDetail') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
  },
};
