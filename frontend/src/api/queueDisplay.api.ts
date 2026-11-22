import axios from 'axios';
import { API_URL } from '@/lib/axios';
import type { ApiSuccessResponse, QueueDisplaySnapshot } from '@/types/api';

export const queueDisplayApi = {
  getSnapshot: async (params: { date?: string; poli?: string } = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== 'ALL')
    );
    const { data } = await axios.get<ApiSuccessResponse<QueueDisplaySnapshot>>(
      `${API_URL}/public/queue-display`,
      { params: cleanParams, timeout: 10000 }
    );
    return data.data;
  },

  getStreamUrl: (params: { date?: string; poli?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.date) qs.set('date', params.date);
    if (params.poli && params.poli !== 'ALL') qs.set('poli', params.poli);
    const query = qs.toString();
    return `${API_URL}/public/queue-display/stream${query ? `?${query}` : ''}`;
  },
};
