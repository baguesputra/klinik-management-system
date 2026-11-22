import { api } from '@/lib/axios';
import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  Appointment,
  AppointmentStatus,
} from '@/types/api';

export interface AppointmentsQuery {
  page?: number;
  limit?: number;
  date?: string;
  status?: AppointmentStatus | '';
  doctorId?: string;
  patientId?: string;
  poliId?: string;
  isBpjs?: 'true' | 'false' | '';
}

export const appointmentsApi = {
  getAll: async (params: AppointmentsQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Appointment>>(
      '/appointments',
      { params: cleanParams }
    );
    return data;
  },

  getMy: async (params: AppointmentsQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Appointment>>(
      '/appointments/my',
      { params: cleanParams }
    );
    return data;
  },

  getById: async (id: string) => {
    const { data } = await api.get<ApiSuccessResponse<Appointment>>(
      `/appointments/${id}`
    );
    return data.data;
  },

  create: async (payload: {
    patientId: string;
    doctorId: string;
    poliId?: string;
    date: string;
    complaint: string;
    source?: 'WALK_IN' | 'WEB' | 'MOBILE_JKN';
    isBpjs?: boolean;
    bpjsNo?: string;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<Appointment>>(
      '/appointments',
      payload
    );
    return data.data;
  },

  createMy: async (payload: {
    doctorId: string;
    poliId?: string;
    date: string;
    complaint: string;
    isBpjs?: boolean;
    bpjsNo?: string;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<Appointment>>(
      '/appointments/my',
      payload
    );
    return data.data;
  },

  updateStatus: async (
    id: string,
    payload: { status: 'DIPANGGIL' | 'SELESAI' | 'DIBATALKAN'; notes?: string }
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<Appointment>>(
      `/appointments/${id}/status`,
      payload
    );
    return data.data;
  },

  cancel: async (id: string) => {
    const { data } = await api.delete<ApiSuccessResponse<Appointment>>(
      `/appointments/${id}`
    );
    return data.data;
  },
};
