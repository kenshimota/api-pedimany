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

export const appointmentPaths = {
  '/api/v1/appointments/statuses': {
    get: {
      tags: ['Appointment Statuses'],
      summary: 'Lista estados de cita (alias)',
      description: 'Alias de /api/v1/appointment-statuses.',
      operationId: 'appointmentsStatusesAlias',
      responses: {
        200: { description: 'Estados de cita.', content: dataArrayContent('AppointmentStatus') },
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/appointments': {
    post: {
      tags: ['Appointments'],
      summary: 'Crea una cita',
      description:
        'Calcula endsAt en UTC con la duración del servicio, valida tienda activa, referencias de la misma tienda, fechas futuras y solapamientos ignorando citas canceladas. Client crea en estado requested; admin o manicurista crean approved.',
      operationId: 'appointmentsCreate',
      requestBody: requestBody(ref('CreateAppointmentRequest')),
      responses: {
        201: { description: 'Cita creada.', content: dataContent('Appointment') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        409: conflict,
      },
    },
    get: {
      tags: ['Appointments'],
      summary: 'Lista citas',
      description:
        'Alcance por rol: admin global, manicurista su tienda y client sus fichas vinculadas. Filtros: storeId/store_id, clientId/client_id, manicuristId/manicurist_id, status o statusId/status_id, date o from/to.',
      operationId: 'appointmentsList',
      parameters: [
        { name: 'storeId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'clientId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'manicuristId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        {
          name: 'status',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['requested', 'approved', 'completed', 'cancelled', 'no_show'],
          },
        },
        { name: 'statusId', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'date', in: 'query', schema: { type: 'string', format: 'date' } },
        { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
        { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
        ...pageParams,
      ],
      responses: {
        200: { description: 'Lista paginada de citas.', content: paginatedContent('Appointment') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
      },
    },
  },
  '/api/v1/appointments/{id}': {
    get: {
      tags: ['Appointments'],
      summary: 'Obtiene una cita',
      description: 'Las citas fuera del alcance del actor responden 404.',
      operationId: 'appointmentsGet',
      parameters: [idParam],
      responses: {
        200: { description: 'Detalle de la cita.', content: dataContent('Appointment') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
      },
    },
    patch: {
      tags: ['Appointments'],
      summary: 'Reprograma o edita una cita',
      description:
        'Solo admin o la manicurista asignada de la tienda, en estados requested/approved. No permite cambiar storeId, clientId ni manicuristId en citas approved. Recalcula endsAt y revalida solapamientos.',
      operationId: 'appointmentsUpdate',
      parameters: [idParam],
      requestBody: requestBody(ref('UpdateAppointmentRequest')),
      responses: {
        200: { description: 'Cita actualizada.', content: dataContent('Appointment') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
  },
  '/api/v1/appointments/{id}/approve': {
    post: {
      tags: ['Appointments'],
      summary: 'Aprueba una cita solicitada',
      description:
        'Solo la manicurista asignada de la tienda puede aprobar una cita requested. Registra approvedAt y approvedByUserId.',
      operationId: 'appointmentsApprove',
      parameters: [idParam],
      responses: {
        200: { description: 'Cita aprobada.', content: dataContent('Appointment') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
  },
  '/api/v1/appointments/{id}/reject': {
    post: {
      tags: ['Appointments'],
      summary: 'Rechaza una cita solicitada',
      description:
        'Pasa una cita requested a cancelled. Permitido a la manicurista asignada o staff con acceso a la tienda.',
      operationId: 'appointmentsReject',
      parameters: [idParam],
      responses: {
        200: { description: 'Cita rechazada.', content: dataContent('Appointment') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
  },
  '/api/v1/appointments/{id}/status': {
    patch: {
      tags: ['Appointments'],
      summary: 'Cambia el estado de una cita',
      description:
        'Transiciones permitidas: requested -> cancelled; approved -> completed/cancelled/no_show; los estados terminales no cambian. Aprobar debe hacerse por /approve.',
      operationId: 'appointmentsChangeStatus',
      parameters: [idParam],
      requestBody: requestBody(ref('ChangeAppointmentStatusRequest')),
      responses: {
        200: { description: 'Estado actualizado.', content: dataContent('Appointment') },
        400: badRequest,
        401: unauthorized,
        403: forbidden,
        404: notFound,
        409: conflict,
      },
    },
  },
};
