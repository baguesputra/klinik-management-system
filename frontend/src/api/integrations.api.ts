import { api } from '@/lib/axios';
import type {
  AntreanStatusInfo,
  ApiPaginatedResponse,
  ApiSuccessResponse,
  Appointment,
  BpjsPesertaInfo,
  Icd10Item,
  IntegrationConfig,
  IntegrationMode,
  IntegrationProvider,
  IntegrationSummary,
  IntegrationSyncLog,
  KfaItem,
  PcareReferences,
  Poli,
  SyncStatus,
} from '@/types/api';

export interface IntegrationLogsQuery {
  page?: number;
  limit?: number;
  provider?: IntegrationProvider | '';
  status?: SyncStatus | '';
  resourceType?: string;
  entityType?: string;
  search?: string;
}

export const integrationsApi = {
  getConfigs: async () => {
    const { data } = await api.get<ApiSuccessResponse<IntegrationConfig[]>>(
      '/integrations/config'
    );
    return data.data;
  },

  updateConfig: async (
    provider: IntegrationProvider,
    payload: {
      mode?: IntegrationMode;
      isEnabled?: boolean;
      autoSync?: boolean;
      baseUrl?: string | null;
      organizationId?: string | null;
      clientId?: string | null;
      clientSecret?: string | null;
      userKey?: string | null;
      username?: string | null;
      password?: string | null;
      kdAplikasi?: string | null;
      metadata?: Record<string, unknown> | null;
    }
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<IntegrationConfig>>(
      `/integrations/config/${provider}`,
      payload
    );
    return data.data;
  },

  testConnection: async (provider: IntegrationProvider) => {
    const { data } = await api.post<
      ApiSuccessResponse<{
        ok: boolean;
        mode: IntegrationMode;
        data: Record<string, unknown>;
        logId?: string;
      }>
    >(`/integrations/test/${provider}`);
    return data.data;
  },

  getSummary: async () => {
    const { data } = await api.get<ApiSuccessResponse<IntegrationSummary>>(
      '/integrations/summary'
    );
    return data.data;
  },

  getLogs: async (params: IntegrationLogsQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<IntegrationSyncLog>>(
      '/integrations/logs',
      { params: cleanParams }
    );
    return data;
  },

  retryLog: async (logId: string) => {
    const { data } = await api.post<
      ApiSuccessResponse<{ retriedLogId: string; result: unknown }>
    >(`/integrations/logs/${logId}/retry`);
    return data.data;
  },

  // ── Poli ──────────────────────────────────────────────
  getPolis: async () => {
    const { data } = await api.get<ApiSuccessResponse<Poli[]>>('/integrations/polis');
    return data.data;
  },

  createPoli: async (payload: {
    code: string;
    name: string;
    bpjsPoliCode?: string | null;
    satusehatLocationId?: string | null;
    isActive?: boolean;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<Poli>>(
      '/integrations/polis',
      payload
    );
    return data.data;
  },

  updatePoli: async (
    id: string,
    payload: {
      code?: string;
      name?: string;
      bpjsPoliCode?: string | null;
      satusehatLocationId?: string | null;
      isActive?: boolean;
    }
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<Poli>>(
      `/integrations/polis/${id}`,
      payload
    );
    return data.data;
  },

  deletePoli: async (id: string) => {
    const { data } = await api.delete<ApiSuccessResponse<{ deleted: boolean; id: string }>>(
      `/integrations/polis/${id}`
    );
    return data.data;
  },

  // ── Referensi ─────────────────────────────────────────
  searchIcd10: async (q = '', limit = 20) => {
    const { data } = await api.get<ApiSuccessResponse<Icd10Item[]>>(
      '/integrations/references/icd10',
      { params: { q, limit } }
    );
    return data.data;
  },

  searchKfa: async (q = '', limit = 20) => {
    const { data } = await api.get<ApiSuccessResponse<KfaItem[]>>(
      '/integrations/references/kfa',
      { params: { q, limit } }
    );
    return data.data;
  },

  getPcareReferences: async () => {
    const { data } = await api.get<ApiSuccessResponse<PcareReferences>>(
      '/integrations/references/pcare'
    );
    return data.data;
  },

  // ── SATUSEHAT Actions ─────────────────────────────────
  lookupPatient: async (payload: { nik: string; patientId?: string }) => {
    const { data } = await api.post<
      ApiSuccessResponse<{
        nik: string;
        satusehatPatientId: string;
        name?: string;
        mode: IntegrationMode;
      }>
    >('/integrations/satusehat/lookup-patient', payload);
    return data.data;
  },

  lookupPractitioner: async (payload: { nik: string; doctorId?: string }) => {
    const { data } = await api.post<
      ApiSuccessResponse<{
        nik: string;
        satusehatPractitionerId: string;
        name?: string;
        mode: IntegrationMode;
      }>
    >('/integrations/satusehat/lookup-practitioner', payload);
    return data.data;
  },

  syncEncounter: async (appointmentId: string) => {
    const { data } = await api.post<
      ApiSuccessResponse<{ ok: boolean; externalId?: string; error?: string }>
    >(`/integrations/satusehat/sync/encounter/${appointmentId}`);
    return data.data;
  },

  syncMedicalRecord: async (recordId: string) => {
    const { data } = await api.post<
      ApiSuccessResponse<{
        ok: boolean;
        satusehatConditionId?: string;
        observationCount?: number;
        error?: string;
      }>
    >(`/integrations/satusehat/sync/medical-record/${recordId}`);
    return data.data;
  },

  syncPrescription: async (
    prescriptionId: string,
    stage: 'REQUEST' | 'DISPENSE' = 'REQUEST'
  ) => {
    const { data } = await api.post<
      ApiSuccessResponse<{ ok: boolean; externalIds?: string[]; error?: string }>
    >(`/integrations/satusehat/sync/prescription/${prescriptionId}`, { stage });
    return data.data;
  },

  // ── BPJS PCare & Antrean FKTP ─────────────────────────
  checkPeserta: async (payload: {
    nik?: string;
    bpjsNo?: string;
    patientId?: string;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<BpjsPesertaInfo>>(
      '/integrations/bpjs/peserta',
      payload
    );
    return data.data;
  },

  syncPendaftaran: async (appointmentId: string) => {
    const { data } = await api.post<
      ApiSuccessResponse<{ ok: boolean; externalId?: string; error?: string }>
    >(`/integrations/bpjs/sync/pendaftaran/${appointmentId}`);
    return data.data;
  },

  syncKunjungan: async (recordId: string) => {
    const { data } = await api.post<
      ApiSuccessResponse<{ ok: boolean; externalId?: string; error?: string }>
    >(`/integrations/bpjs/sync/kunjungan/${recordId}`);
    return data.data;
  },

  getStatusAntrean: async (params: { poliId?: string; date?: string } = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiSuccessResponse<AntreanStatusInfo>>(
      '/integrations/bpjs/antrean/status',
      { params: cleanParams }
    );
    return data.data;
  },

  ambilAntrean: async (payload: {
    nik?: string;
    bpjsNo?: string;
    patientId?: string;
    poliId?: string;
    bpjsPoliCode?: string;
    date?: string;
    complaint?: string;
  }) => {
    const { data } = await api.post<
      ApiSuccessResponse<{
        appointment: Appointment;
        bookingCode: string;
        queueNumber: number;
        statusInfo: AntreanStatusInfo;
      }>
    >('/integrations/bpjs/antrean/ambil', payload);
    return data.data;
  },

  batalAntrean: async (payload: { bookingCode: string; reason?: string }) => {
    const { data } = await api.post<ApiSuccessResponse<Appointment>>(
      '/integrations/bpjs/antrean/batal',
      payload
    );
    return data.data;
  },
};
