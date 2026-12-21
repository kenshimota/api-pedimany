import {
  badRequest,
  conflict,
  dataArrayContent,
  dataContent,
  jsonContent,
  publicSecurity,
  ref,
  requestBody,
  tooManyRequests,
  unauthorized,
} from './openapi.shared';

export const authPaths = {
  '/api/v1/auth/login': {
    post: {
      tags: ['Auth'],
      summary: 'Inicia sesión',
      description:
        'Autentica un usuario activo y devuelve un token bearer opaco. Aplica rate limiting por IP y por cuenta; los errores de credenciales son genéricos.',
      operationId: 'authLogin',
      security: publicSecurity,
      requestBody: requestBody(ref('LoginRequest')),
      responses: {
        200: { description: 'Sesión creada.', content: dataContent('LoginResult') },
        400: badRequest,
        401: unauthorized,
        429: tooManyRequests,
      },
    },
  },
  '/api/v1/auth/register': {
    post: {
      tags: ['Auth'],
      summary: 'Registra una cuenta de clienta',
      description:
        'Crea un usuario con rol client y lo vincula a fichas activas de tiendas verificadas mediante teléfono y email coincidentes. Aplica rate limiting por IP.',
      operationId: 'authRegister',
      security: publicSecurity,
      requestBody: requestBody(ref('RegisterRequest')),
      responses: {
        201: { description: 'Cuenta creada.', content: dataContent('AuthProfile') },
        400: badRequest,
        409: conflict,
        429: tooManyRequests,
      },
    },
  },
  '/api/v1/auth/logout': {
    post: {
      tags: ['Auth'],
      summary: 'Cierra la sesión actual',
      description: 'Revoca el token bearer de la sesión actual.',
      operationId: 'authLogout',
      responses: {
        200: { description: 'Sesión revocada.', content: dataContent('LogoutResult') },
        401: unauthorized,
      },
    },
  },
  '/api/v1/auth/me': {
    get: {
      tags: ['Auth'],
      summary: 'Obtiene el perfil autenticado',
      description: 'Devuelve el perfil seguro con roles, tienda y vínculos userClients.',
      operationId: 'authMe',
      responses: {
        200: { description: 'Perfil del actor.', content: dataContent('AuthProfile') },
        401: unauthorized,
      },
    },
  },
  '/api/v1/auth/clients': {
    get: {
      tags: ['Auth'],
      summary: 'Lista las fichas vinculadas del actor',
      description:
        'Devuelve las fichas de clienta vinculadas al usuario autenticado sin notas internas.',
      operationId: 'authClients',
      responses: {
        200: { description: 'Fichas vinculadas.', content: dataArrayContent('LinkedClient') },
        401: unauthorized,
      },
    },
  },
};
