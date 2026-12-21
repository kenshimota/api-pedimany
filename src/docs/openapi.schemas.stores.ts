export const storeSchemas = {
  Store: {
    type: 'object',
    required: [
      'id',
      'name',
      'address',
      'phone',
      'active',
      'verificationStatus',
      'verifiedAt',
      'verifiedByUserId',
      'verificationNotes',
      'createdAt',
      'updatedAt',
    ],
    properties: {
      id: { type: 'integer' },
      name: { type: 'string' },
      address: { type: 'string', nullable: true },
      phone: { type: 'string', nullable: true },
      active: { type: 'boolean' },
      verificationStatus: { type: 'string', enum: ['unverified', 'verified'] },
      verifiedAt: { type: 'string', format: 'date-time', nullable: true },
      verifiedByUserId: { type: 'integer', nullable: true },
      verificationNotes: { type: 'string', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  StorePublic: {
    type: 'object',
    required: ['id', 'name', 'address', 'phone', 'verificationStatus'],
    properties: {
      id: { type: 'integer' },
      name: { type: 'string' },
      address: { type: 'string', nullable: true },
      phone: { type: 'string', nullable: true },
      verificationStatus: { type: 'string', enum: ['unverified', 'verified'] },
    },
  },
  StoreManicuristSummary: {
    type: 'object',
    required: ['id', 'fullName'],
    properties: { id: { type: 'integer' }, fullName: { type: 'string' } },
  },
  StoreDetail: {
    allOf: [
      { $ref: '#/components/schemas/Store' },
      {
        type: 'object',
        required: ['manicurists', 'services'],
        properties: {
          manicurists: {
            type: 'array',
            items: { $ref: '#/components/schemas/StoreManicuristSummary' },
          },
          services: { type: 'array', items: { $ref: '#/components/schemas/Service' } },
        },
      },
    ],
  },
  StorePublicDetail: {
    allOf: [
      { $ref: '#/components/schemas/StorePublic' },
      {
        type: 'object',
        required: ['manicurists', 'services'],
        properties: {
          manicurists: {
            type: 'array',
            items: { $ref: '#/components/schemas/StoreManicuristSummary' },
          },
          services: { type: 'array', items: { $ref: '#/components/schemas/Service' } },
        },
      },
    ],
  },
  CreateStoreRequest: {
    type: 'object',
    required: ['name'],
    additionalProperties: false,
    properties: {
      name: { type: 'string', maxLength: 150 },
      address: { type: 'string', nullable: true, maxLength: 1000 },
      phone: { type: 'string', nullable: true, maxLength: 30 },
    },
  },
  UpdateStoreRequest: {
    type: 'object',
    additionalProperties: false,
    properties: {
      name: { type: 'string', maxLength: 150 },
      address: { type: 'string', nullable: true, maxLength: 1000 },
      phone: { type: 'string', nullable: true, maxLength: 30 },
      active: { type: 'boolean' },
    },
  },
  StoreVerificationEvent: {
    type: 'object',
    required: ['id', 'storeId', 'verificationStatus', 'changedByUserId', 'notes', 'createdAt'],
    properties: {
      id: { type: 'integer' },
      storeId: { type: 'integer' },
      verificationStatus: { type: 'string', enum: ['unverified', 'verified'] },
      changedByUserId: { type: 'integer' },
      notes: { type: 'string', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  SuperAdminStoreDetail: {
    allOf: [
      { $ref: '#/components/schemas/Store' },
      {
        type: 'object',
        required: ['verificationEvents'],
        properties: {
          verificationEvents: {
            type: 'array',
            items: { $ref: '#/components/schemas/StoreVerificationEvent' },
          },
        },
      },
    ],
  },
  VerificationUpdateRequest: {
    type: 'object',
    required: ['verificationStatus'],
    additionalProperties: false,
    properties: {
      verificationStatus: { type: 'string', enum: ['unverified', 'verified'] },
      verification_status: { type: 'string', enum: ['unverified', 'verified'] },
      notes: { type: 'string', nullable: true, maxLength: 2000 },
    },
  },
};
