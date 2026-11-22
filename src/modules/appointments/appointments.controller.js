// src/modules/appointments/appointments.controller.js
import { appointmentsService } from './appointments.service.js';
import { integrationsService } from '../integrations/integrations.service.js';
import { emitQueueDisplayUpdate } from '../queue-display/queueDisplay.bus.js';
import { buildCallEventPayload } from '../queue-display/queueDisplay.service.js';
import { ApiResponse } from '../../utils/ApiResponse.js';

export class AppointmentsController {
  async getAll(req, res, next) {
    try {
      const { appointments, pagination } = await appointmentsService.getAll(req.query);
      return ApiResponse.paginated(res, appointments, pagination, 'Appointments retrieved');
    } catch (err) { next(err); }
  }

  async getMyAppointments(req, res, next) {
    try {
      const { appointments, pagination } = await appointmentsService.getMyAppointments(
        req.user.id,
        req.query
      );
      return ApiResponse.paginated(res, appointments, pagination, 'My appointments retrieved');
    } catch (err) { next(err); }
  }

  async getById(req, res, next) {
    try {
      const appointment = await appointmentsService.getById(
        req.params.id,
        req.user.id,
        req.user.role
      );
      return ApiResponse.success(res, appointment);
    } catch (err) { next(err); }
  }

  async createMyAppointment(req, res, next) {
    try {
      const appointment = await appointmentsService.createMyAppointment(
        req.user.id,
        req.body
      );
      await integrationsService.triggerAutoSyncAfterAppointment(appointment.id);
      const refreshed = await appointmentsService.getById(
        appointment.id,
        req.user.id,
        req.user.role
      );
      emitQueueDisplayUpdate({
        type: 'APPOINTMENT_CREATED',
        appointmentId: refreshed.id,
      });
      return ApiResponse.created(res, refreshed, 'Appointment created successfully');
    } catch (err) { next(err); }
  }

  async create(req, res, next) {
    try {
      const appointment = await appointmentsService.create(req.body);
      await integrationsService.triggerAutoSyncAfterAppointment(appointment.id);
      const refreshed = await appointmentsService.getById(
        appointment.id,
        req.user.id,
        req.user.role
      );
      emitQueueDisplayUpdate({
        type: 'APPOINTMENT_CREATED',
        appointmentId: refreshed.id,
      });
      return ApiResponse.created(res, refreshed, 'Appointment created successfully');
    } catch (err) { next(err); }
  }

  async quickCheckIn(req, res, next) {
    try {
      const result = await appointmentsService.quickCheckIn(req.body);
      await integrationsService.triggerAutoSyncAfterAppointment(result.appointment.id);
      const refreshed = await appointmentsService.getById(
        result.appointment.id,
        req.user.id,
        req.user.role
      );
      emitQueueDisplayUpdate({
        type: 'APPOINTMENT_CREATED',
        appointmentId: refreshed.id,
      });
      return ApiResponse.created(
        res,
        {
          appointment: refreshed,
          isNewPatient: result.isNewPatient,
          temporaryPassword: result.temporaryPassword,
        },
        'Pendaftaran antrean cepat berhasil'
      );
    } catch (err) { next(err); }
  }

  async saveTriage(req, res, next) {
    try {
      const updated = await appointmentsService.saveTriage(
        req.params.id,
        req.body,
        req.user.id
      );
      emitQueueDisplayUpdate({
        type: 'TRIAGE_UPDATED',
        appointmentId: updated.id,
      });
      return ApiResponse.success(res, updated, 'Data triage perawat berhasil disimpan');
    } catch (err) { next(err); }
  }

  async updateStatus(req, res, next) {
    try {
      const appointment = await appointmentsService.updateStatus(
        req.params.id,
        req.body,
        req.user.id,
        req.user.role
      );
      if (appointment.status === 'DIPANGGIL') {
        emitQueueDisplayUpdate({
          type: 'APPOINTMENT_CALLED',
          appointmentId: appointment.id,
          callEvent: buildCallEventPayload(appointment, false),
        });
      } else {
        emitQueueDisplayUpdate({
          type: 'APPOINTMENT_UPDATED',
          appointmentId: appointment.id,
        });
      }
      return ApiResponse.success(res, appointment, 'Appointment status updated');
    } catch (err) { next(err); }
  }

  async recall(req, res, next) {
    try {
      const appointment = await appointmentsService.recall(
        req.params.id,
        req.body,
        req.user.id,
        req.user.role
      );
      emitQueueDisplayUpdate({
        type: 'APPOINTMENT_RECALLED',
        appointmentId: appointment.id,
        callEvent: buildCallEventPayload(appointment, true),
      });
      return ApiResponse.success(res, appointment, 'Panggilan ulang antrean dikirim');
    } catch (err) { next(err); }
  }

  async cancel(req, res, next) {
    try {
      const appointment = await appointmentsService.cancel(
        req.params.id,
        req.user.id,
        req.user.role
      );
      emitQueueDisplayUpdate({
        type: 'APPOINTMENT_UPDATED',
        appointmentId: appointment.id,
      });
      return ApiResponse.success(res, appointment, 'Appointment cancelled successfully');
    } catch (err) { next(err); }
  }
}

export const appointmentsController = new AppointmentsController();