import axios from 'axios';
import { BACKEND_URL } from '@/lib/axios';
import type { HealthStatus } from '@/types/api';

export const healthApi = {
  check: async () => {
    const { data } = await axios.get<HealthStatus>(`${BACKEND_URL}/health`, {
      timeout: 5000,
    });
    return data;
  },
};
