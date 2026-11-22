import { api } from '@/lib/axios';
import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  Appointment,
  Doctor,
  DoctorSchedule,
} from '@/types/api';

export interface DoctorsQuery {
  page?: number;
  limit?: number;
  search?: string;
  specialization?: string;
}

export const doctorsApi = {
  getAll: async (params: DoctorsQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Doctor>>('/doctors', {
      params: cleanParams,
    });
    return data;
  },

  getMe: async () => {
    const { data } = await api.get<ApiSuccessResponse<Doctor>>('/doctors/me');
    return data.data;
  },

  getById: async (id: string) => {
    const { data } = await api.get<ApiSuccessResponse<Doctor>>(`/doctors/${id}`);
    return data.data;
  },

  create: async (payload: {
    userId: string;
    specialization: string;
    licenseNumber: string;
    schedule: DoctorSchedule;
    consultFee?: number;
    nik?: string;
    poliId?: string;
    bpjsDoctorCode?: string;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<Doctor>>(
      '/doctors',
      payload
    );
    return data.data;
  },

  update: async (
    id: string,
    payload: {
      specialization?: string;
      licenseNumber?: string;
      schedule?: DoctorSchedule;
      consultFee?: number;
      nik?: string | null;
      poliId?: string | null;
      bpjsDoctorCode?: string | null;
    }
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<Doctor>>(
      `/doctors/${id}`,
      payload
    );
    return data.data;
  },

  delete: async (id: string) => {
    await api.delete(`/doctors/${id}`);
  },

  getAppointments: async (
    doctorId: string,
    params: { page?: number; limit?: number; date?: string; status?: string } = {}
  ) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Appointment>>(
      `/doctors/${doctorId}/appointments`,
      { params: cleanParams }
    );
    return data;
  },
};
