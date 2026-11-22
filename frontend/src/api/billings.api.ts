import { api } from '@/lib/axios';
import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  Billing,
  DailyReport,
  MonthlyReport,
  Payment,
  PaymentMethod,
  PaymentStatus,
  VoidRequestItem,
  VoidStatus,
} from '@/types/api';

export interface BillingsQuery {
  page?: number;
  limit?: number;
  paymentStatus?: PaymentStatus | '';
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export const billingsApi = {
  getAll: async (params: BillingsQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Billing>>(
      '/billings',
      { params: cleanParams }
    );
    return data;
  },

  getMy: async (params: BillingsQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<Billing>>(
      '/billings/my',
      { params: cleanParams }
    );
    return data;
  },

  getById: async (id: string) => {
    const { data } = await api.get<ApiSuccessResponse<Billing>>(
      `/billings/${id}`
    );
    return data.data;
  },

  create: async (payload: {
    appointmentId: string;
    consultFee: number;
    notes?: string;
    isBpjs?: boolean;
    bpjsNo?: string;
    bpjsCoveredAmount?: number;
    insuranceProvider?: string;
    insuranceClaimNo?: string;
    insuranceCovered?: number;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<Billing>>(
      '/billings',
      payload
    );
    return data.data;
  },

  update: async (
    id: string,
    payload: {
      consultFee?: number;
      notes?: string;
      isBpjs?: boolean;
      bpjsNo?: string;
      bpjsCoveredAmount?: number;
      insuranceProvider?: string;
      insuranceClaimNo?: string;
      insuranceCovered?: number;
    }
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<Billing>>(
      `/billings/${id}`,
      payload
    );
    return data.data;
  },

  updateMedicineFee: async (id: string, medicineFee: number) => {
    const { data } = await api.patch<ApiSuccessResponse<Billing>>(
      `/billings/${id}/medicine-fee`,
      { medicineFee }
    );
    return data.data;
  },

  addPayment: async (
    billingId: string,
    payload: {
      amount: number;
      amountPaid: number;
      method: PaymentMethod;
      referenceNo?: string;
      notes?: string;
    }
  ) => {
    const { data } = await api.post<
      ApiSuccessResponse<{
        payment: Payment;
        billingStatus: PaymentStatus;
        totalAmount: string | number;
        paidAmount: number;
        remainingAmount: number;
      }>
    >(`/billings/${billingId}/payments`, payload);
    return data.data;
  },

  getPayments: async (billingId: string) => {
    const { data } = await api.get<ApiSuccessResponse<Payment[]>>(
      `/billings/${billingId}/payments`
    );
    return data.data;
  },

  getVoidRequests: async (
    params: { page?: number; limit?: number; status?: VoidStatus | '' } = {}
  ) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<VoidRequestItem>>(
      '/billings/void-requests',
      { params: cleanParams }
    );
    return data;
  },

  requestVoid: async (billingId: string, paymentId: string, reason: string) => {
    const { data } = await api.post<
      ApiSuccessResponse<{ id: string; reason: string; status: VoidStatus }>
    >(`/billings/${billingId}/payments/${paymentId}/void`, { reason });
    return data.data;
  },

  reviewVoid: async (
    billingId: string,
    paymentId: string,
    payload: { status: 'APPROVED' | 'REJECTED'; reviewNotes: string }
  ) => {
    const { data } = await api.patch<
      ApiSuccessResponse<{ id: string; status: VoidStatus; reviewNotes: string }>
    >(`/billings/${billingId}/payments/${paymentId}/void`, payload);
    return data.data;
  },

  getDailyReport: async (date?: string) => {
    const { data } = await api.get<ApiSuccessResponse<DailyReport>>(
      '/billings/report/daily',
      { params: date ? { date } : undefined }
    );
    return data.data;
  },

  getMonthlyReport: async (month?: string) => {
    const { data } = await api.get<ApiSuccessResponse<MonthlyReport>>(
      '/billings/report/monthly',
      { params: month ? { month } : undefined }
    );
    return data.data;
  },

  fetchPdfBlob: async (id: string) => {
    const response = await api.get<Blob>(`/billings/${id}/pdf`, {
      responseType: 'blob',
    });
    return response.data;
  },
};
