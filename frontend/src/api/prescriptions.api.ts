import { api } from '@/lib/axios';
import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  Prescription,
  PrescriptionStatus,
} from '@/types/api';

export interface PrescriptionsQuery {
  page?: number;
  limit?: number;
  status?: PrescriptionStatus | '';
  dateFrom?: string;
  dateTo?: string;
}

export const prescriptionsApi = {
  getAll: async (params: PrescriptionsQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Prescription>>(
      '/prescriptions',
      { params: cleanParams }
    );
    return data;
  },

  getMy: async (params: PrescriptionsQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Prescription>>(
      '/prescriptions/my',
      { params: cleanParams }
    );
    return data;
  },

  getById: async (id: string) => {
    const { data } = await api.get<ApiSuccessResponse<Prescription>>(
      `/prescriptions/${id}`
    );
    return data.data;
  },

  create: async (payload: {
    medicalRecordId: string;
    notes?: string;
    items: Array<{
      medicineId: string;
      quantity: number;
      dosage: string;
      notes?: string;
    }>;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<Prescription>>(
      '/prescriptions',
      payload
    );
    return data.data;
  },

  update: async (
    id: string,
    payload: {
      notes?: string;
      items: Array<{
        medicineId: string;
        quantity: number;
        dosage: string;
        notes?: string;
      }>;
    }
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<Prescription>>(
      `/prescriptions/${id}`,
      payload
    );
    return data.data;
  },

  process: async (id: string) => {
    const { data } = await api.patch<ApiSuccessResponse<Prescription>>(
      `/prescriptions/${id}/process`
    );
    return data.data;
  },

  revert: async (id: string) => {
    const { data } = await api.patch<ApiSuccessResponse<Prescription>>(
      `/prescriptions/${id}/revert`
    );
    return data.data;
  },

  dispense: async (
    id: string,
    items: Array<{ prescriptionItemId: string; quantityDispensed: number }>
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<Prescription>>(
      `/prescriptions/${id}/dispense`,
      { items }
    );
    return data.data;
  },

  cancel: async (id: string) => {
    await api.delete(`/prescriptions/${id}`);
  },
};
