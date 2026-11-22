import { api } from '@/lib/axios';
import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  BloodType,
  Gender,
  MedicalRecord,
  Patient,
} from '@/types/api';

export interface PatientsQuery {
  page?: number;
  limit?: number;
  search?: string;
  gender?: Gender | '';
  bloodType?: BloodType | '';
}

export const patientsApi = {
  getAll: async (params: PatientsQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Patient>>('/patients', {
      params: cleanParams,
    });
    return data;
  },

  getMe: async () => {
    const { data } = await api.get<ApiSuccessResponse<Patient>>('/patients/me');
    return data.data;
  },

  createMe: async (payload: {
    dateOfBirth: string;
    gender: Gender;
    address?: string;
    bloodType?: BloodType;
    allergies?: string;
    emergencyContact?: string;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<Patient>>(
      '/patients/me',
      payload
    );
    return data.data;
  },

  getById: async (id: string) => {
    const { data } = await api.get<ApiSuccessResponse<Patient>>(`/patients/${id}`);
    return data.data;
  },

  create: async (payload: {
    name: string;
    email?: string;
    password?: string;
    phone?: string;
    dateOfBirth: string;
    gender: Gender;
    address?: string;
    bloodType?: BloodType;
    allergies?: string;
    emergencyContact?: string;
    nik?: string;
    bpjsNo?: string;
    bpjsClass?: string;
    bpjsStatus?: string;
    bpjsProviderName?: string;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<Patient>>(
      '/patients',
      payload
    );
    return data.data;
  },

  update: async (
    id: string,
    payload: {
      name?: string;
      phone?: string;
      address?: string;
      bloodType?: BloodType;
      allergies?: string;
      emergencyContact?: string;
      nik?: string | null;
      bpjsNo?: string | null;
      bpjsClass?: string | null;
      bpjsStatus?: string | null;
      bpjsProviderName?: string | null;
    }
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<Patient>>(
      `/patients/${id}`,
      payload
    );
    return data.data;
  },

  getMedicalRecords: async (patientId: string) => {
    const { data } = await api.get<ApiSuccessResponse<MedicalRecord[]>>(
      `/patients/${patientId}/medical-records`
    );
    return data.data;
  },

  createMedicalRecord: async (
    patientId: string,
    payload: {
      appointmentId: string;
      diagnosis: string;
      subjective?: string;
      objective?: string;
      plan?: string;
      icd10Code?: string;
      icd10Display?: string;
      dischargeStatus?: string;
      referralFacility?: string;
      referralPoli?: string;
      referralReason?: string;
      notes?: string;
      bloodPressure?: string;
      heartRate?: number;
      respiratoryRate?: number;
      spo2?: number;
      weight?: number;
      height?: number;
      temperature?: number;
    }
  ) => {
    const { data } = await api.post<ApiSuccessResponse<MedicalRecord>>(
      `/patients/${patientId}/medical-records`,
      payload
    );
    return data.data;
  },
};
