export const coreSchemas = {
  ErrorResponse: {
    type: 'object',
    required: ['error'],
    properties: {
      error: {
        type: 'object',
        required: ['code', 'message'],
        properties: { code: { type: 'string' }, message: { type: 'string' } },
      },
    },
  },
  HealthResponse: {
    type: 'object',
    required: ['status', 'database'],
    properties: {
      status: { type: 'string', enum: ['ok', 'degraded'] },
      database: { type: 'string', enum: ['connected', 'disconnected'] },
    },
  },
  Pagination: {
    type: 'object',
    required: ['page', 'pageSize', 'total', 'totalPages'],
    properties: {
      page: { type: 'integer' },
      pageSize: { type: 'integer' },
      total: { type: 'integer' },
      totalPages: { type: 'integer' },
    },
  },
  UserClientLink: {
    type: 'object',
    required: ['id', 'clientId', 'storeId'],
    properties: {
      id: { type: 'integer' },
      clientId: { type: 'integer' },
      storeId: { type: 'integer' },
    },
  },
  AuthProfile: {
    type: 'object',
    required: ['id', 'fullName', 'email', 'active', 'roles', 'storeId', 'store_id', 'userClients'],
    properties: {
      id: { type: 'integer' },
      fullName: { type: 'string' },
      email: { type: 'string', format: 'email' },
      active: { type: 'boolean' },
      roles: { type: 'array', items: { type: 'string' } },
      storeId: { type: 'integer', nullable: true },
      store_id: { type: 'integer', nullable: true },
      userClients: { type: 'array', items: { $ref: '#/components/schemas/UserClientLink' } },
    },
  },
  LoginRequest: {
    type: 'object',
    required: ['email', 'password'],
    additionalProperties: false,
    properties: {
      email: { type: 'string', format: 'email' },
      password: { type: 'string', minLength: 1, maxLength: 128 },
    },
  },
  LoginResult: {
    type: 'object',
    required: ['token', 'expiresAt', 'user'],
    properties: {
      token: { type: 'string', description: 'Token bearer opaco de sesión.' },
      expiresAt: { type: 'string', format: 'date-time' },
      user: { $ref: '#/components/schemas/AuthProfile' },
    },
  },
  LogoutResult: {
    type: 'object',
    required: ['loggedOut'],
    properties: { loggedOut: { type: 'boolean' } },
  },
  RegisterClientLink: {
    type: 'object',
    required: ['clientId', 'phone'],
    additionalProperties: false,
    properties: {
      clientId: { type: 'integer', minimum: 1 },
      phone: { type: 'string', description: 'Teléfono normalizado que coincide con la ficha.' },
    },
  },
  RegisterRequest: {
    type: 'object',
    required: ['fullName', 'email', 'password', 'clientLinks'],
    additionalProperties: false,
    properties: {
      fullName: { type: 'string', minLength: 1, maxLength: 150 },
      email: { type: 'string', format: 'email' },
      password: { type: 'string', minLength: 8, maxLength: 128 },
      clientLinks: {
        type: 'array',
        minItems: 1,
        items: { $ref: '#/components/schemas/RegisterClientLink' },
      },
    },
  },
  LinkedClient: {
    type: 'object',
    required: ['id', 'clientId', 'storeId', 'fullName', 'email', 'phone', 'active'],
    properties: {
      id: { type: 'integer' },
      clientId: { type: 'integer' },
      storeId: { type: 'integer' },
      fullName: { type: 'string' },
      email: { type: 'string', format: 'email', nullable: true },
      phone: { type: 'string' },
      active: { type: 'boolean' },
    },
  },
  User: {
    type: 'object',
    required: ['id', 'storeId', 'fullName', 'email', 'active', 'roles', 'createdAt', 'updatedAt'],
    properties: {
      id: { type: 'integer' },
      storeId: { type: 'integer', nullable: true },
      fullName: { type: 'string' },
      email: { type: 'string', format: 'email' },
      active: { type: 'boolean' },
      roles: { type: 'array', items: { type: 'string' } },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  UserDetail: {
    allOf: [
      { $ref: '#/components/schemas/User' },
      {
        type: 'object',
        required: ['userClients'],
        properties: {
          userClients: { type: 'array', items: { $ref: '#/components/schemas/UserClientLink' } },
        },
      },
    ],
  },
  CreateUserRequest: {
    type: 'object',
    required: ['fullName', 'email', 'password', 'roles'],
    additionalProperties: false,
    properties: {
      storeId: { type: 'integer', nullable: true },
      store_id: { type: 'integer', nullable: true },
      fullName: { type: 'string', maxLength: 150 },
      full_name: { type: 'string', maxLength: 150 },
      email: { type: 'string', format: 'email' },
      password: { type: 'string', minLength: 8, maxLength: 128 },
      roles: { type: 'array', minItems: 1, items: { type: 'string' } },
      clientIds: { type: 'array', items: { type: 'integer', minimum: 1 } },
      client_ids: { type: 'array', items: { type: 'integer', minimum: 1 } },
    },
  },
  UpdateUserRequest: {
    type: 'object',
    additionalProperties: false,
    properties: {
      storeId: { type: 'integer', nullable: true },
      store_id: { type: 'integer', nullable: true },
      fullName: { type: 'string', maxLength: 150 },
      full_name: { type: 'string', maxLength: 150 },
      email: { type: 'string', format: 'email' },
      password: { type: 'string', minLength: 8, maxLength: 128 },
      roles: { type: 'array', minItems: 1, items: { type: 'string' } },
      clientIds: { type: 'array', items: { type: 'integer', minimum: 1 } },
      client_ids: { type: 'array', items: { type: 'integer', minimum: 1 } },
    },
  },
  Client: {
    type: 'object',
    required: [
      'id',
      'storeId',
      'fullName',
      'phone',
      'email',
      'notes',
      'active',
      'createdAt',
      'updatedAt',
    ],
    properties: {
      id: { type: 'integer' },
      storeId: { type: 'integer' },
      fullName: { type: 'string' },
      phone: { type: 'string' },
      email: { type: 'string', format: 'email', nullable: true },
      notes: { type: 'string', nullable: true },
      active: { type: 'boolean' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  ClientDetail: {
    allOf: [
      { $ref: '#/components/schemas/Client' },
      {
        type: 'object',
        required: ['userLinks'],
        properties: {
          userLinks: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'userId'],
              properties: { id: { type: 'integer' }, userId: { type: 'integer' } },
            },
          },
        },
      },
    ],
  },
  CreateClientRequest: {
    type: 'object',
    required: ['fullName', 'phone'],
    additionalProperties: false,
    properties: {
      storeId: { type: 'integer', minimum: 1 },
      store_id: { type: 'integer', minimum: 1 },
      fullName: { type: 'string', maxLength: 150 },
      full_name: { type: 'string', maxLength: 150 },
      phone: { type: 'string' },
      email: { type: 'string', format: 'email', nullable: true },
      notes: { type: 'string', nullable: true, maxLength: 5000 },
    },
  },
  UpdateClientRequest: {
    type: 'object',
    additionalProperties: false,
    properties: {
      fullName: { type: 'string', maxLength: 150 },
      full_name: { type: 'string', maxLength: 150 },
      phone: { type: 'string' },
      email: { type: 'string', format: 'email', nullable: true },
      notes: { type: 'string', nullable: true, maxLength: 5000 },
    },
  },
};
