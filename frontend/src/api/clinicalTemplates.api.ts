import { api } from '@/lib/axios';
import type {
  ApiSuccessResponse,
  ClinicalTemplate,
  ClinicalTemplateItem,
} from '@/types/api';

export const clinicalTemplatesApi = {
  getAll: async (params: { category?: string; search?: string } = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiSuccessResponse<ClinicalTemplate[]>>(
      '/clinical-templates',
      { params: cleanParams }
    );
    return data.data;
  },

  create: async (payload: {
    name: string;
    category?: string;
    icd10Code?: string;
    icd10Display?: string;
    diagnosis: string;
    subjective?: string;
    objective?: string;
    plan?: string;
    notes?: string;
    dischargeStatus?: string;
    items: ClinicalTemplateItem[];
    isGlobal?: boolean;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<ClinicalTemplate>>(
      '/clinical-templates',
      payload
    );
    return data.data;
  },

  update: async (
    id: string,
    payload: Partial<{
      name: string;
      category: string | null;
      icd10Code: string | null;
      icd10Display: string | null;
      diagnosis: string;
      subjective: string | null;
      objective: string | null;
      plan: string | null;
      notes: string | null;
      dischargeStatus: string | null;
      items: ClinicalTemplateItem[];
      isActive: boolean;
    }>
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<ClinicalTemplate>>(
      `/clinical-templates/${id}`,
      payload
    );
    return data.data;
  },

  remove: async (id: string) => {
    await api.delete(`/clinical-templates/${id}`);
  },
};
