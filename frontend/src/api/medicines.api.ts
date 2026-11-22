import { api } from '@/lib/axios';
import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  Medicine,
  StockMutation,
  StockMutationType,
} from '@/types/api';

export interface MedicinesQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  isLowStock?: 'true' | 'false' | '';
  isActive?: 'true' | 'false' | '';
  isExpired?: 'true' | 'false' | '';
  expiryBefore?: string;
}

export const medicinesApi = {
  getAll: async (params: MedicinesQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Medicine>>(
      '/medicines',
      { params: cleanParams }
    );
    return data;
  },

  getById: async (id: string) => {
    const { data } = await api.get<ApiSuccessResponse<Medicine>>(
      `/medicines/${id}`
    );
    return data.data;
  },

  create: async (payload: {
    name: string;
    genericName?: string;
    category: string;
    unit: string;
    price: number;
    stock?: number;
    minStock?: number;
    description?: string;
    expiryDate?: string;
    kfaCode?: string;
    kfaDisplay?: string;
    bpjsMedicineCode?: string;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<Medicine>>(
      '/medicines',
      payload
    );
    return data.data;
  },

  update: async (
    id: string,
    payload: {
      name?: string;
      genericName?: string;
      category?: string;
      unit?: string;
      price?: number;
      minStock?: number;
      description?: string;
      expiryDate?: string;
      kfaCode?: string | null;
      kfaDisplay?: string | null;
      bpjsMedicineCode?: string | null;
    }
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<Medicine>>(
      `/medicines/${id}`,
      payload
    );
    return data.data;
  },

  delete: async (id: string) => {
    await api.delete(`/medicines/${id}`);
  },

  addStockMutation: async (
    id: string,
    payload: { type: StockMutationType; quantity: number; reason: string }
  ) => {
    const { data } = await api.post<
      ApiSuccessResponse<{
        medicine: Medicine;
        mutation: StockMutation;
        previousStock: number;
        currentStock: number;
      }>
    >(`/medicines/${id}/stock`, payload);
    return data.data;
  },

  getStockMutations: async (
    id: string,
    params: {
      page?: number;
      limit?: number;
      type?: StockMutationType | '';
      dateFrom?: string;
      dateTo?: string;
    } = {}
  ) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<StockMutation>>(
      `/medicines/${id}/stock`,
      { params: cleanParams }
    );
    return data;
  },
};
