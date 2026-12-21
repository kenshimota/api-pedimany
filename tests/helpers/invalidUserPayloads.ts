export interface InvalidUserPayloadCase {
  payload: Record<string, unknown>;
  status: number;
}

export const INVALID_CREATE_USER_PAYLOADS: InvalidUserPayloadCase[] = [
  {
    payload: {
      fullName: 'Sin Rol',
      email: 'x1@example.com',
      password: 'Client1234',
      roles: [],
    },
    status: 400,
  },
  {
    payload: {
      fullName: 'Duplicado',
      email: 'x2@example.com',
      password: 'Client1234',
      roles: ['admin', 'admin'],
    },
    status: 400,
  },
  {
    payload: {
      fullName: 'Escalada',
      email: 'x3@example.com',
      password: 'Client1234',
      roles: ['super_admin'],
    },
    status: 403,
  },
  {
    payload: {
      fullName: 'Desconocido',
      email: 'x4@example.com',
      password: 'Client1234',
      roles: ['owner'],
    },
    status: 400,
  },
  {
    payload: {
      fullName: 'Sin Tienda',
      email: 'x5@example.com',
      password: 'Client1234',
      roles: ['manicurist'],
    },
    status: 400,
  },
  {
    payload: {
      fullName: 'Clienta Con Tienda',
      email: 'x6@example.com',
      password: 'Client1234',
      roles: ['client'],
      storeId: 1,
    },
    status: 400,
  },
  {
    payload: {
      fullName: 'Roles Incompatibles',
      email: 'x7@example.com',
      password: 'Client1234',
      roles: ['client', 'manicurist'],
      storeId: 1,
    },
    status: 400,
  },
  {
    payload: {
      fullName: 'Tienda Inexistente',
      email: 'x8@example.com',
      password: 'Client1234',
      roles: ['manicurist'],
      storeId: 999,
    },
    status: 400,
  },
  {
    payload: {
      fullName: 'Clienta Inválida',
      email: 'x9@example.com',
      password: 'Client1234',
      roles: ['client'],
      clientIds: [999],
    },
    status: 400,
  },
  {
    payload: {
      fullName: 'Misma Tienda',
      email: 'x10@example.com',
      password: 'Client1234',
      roles: ['client'],
      clientIds: [10, 30],
    },
    status: 400,
  },
  {
    payload: {
      fullName: 'Escalada',
      email: 'x11@example.com',
      password: 'Client1234',
      roles: ['admin'],
      storeId: 1,
      unknown: true,
    },
    status: 400,
  },
];
