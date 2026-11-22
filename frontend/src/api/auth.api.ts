import { api } from '@/lib/axios';
import type { ApiSuccessResponse, AuthUser } from '@/types/api';

export const authApi = {
  login: async (payload: { email: string; password: string }) => {
    const { data } = await api.post<
      ApiSuccessResponse<{
        user: AuthUser;
        accessToken: string;
        refreshToken: string;
      }>
    >('/auth/login', payload);
    return data.data;
  },

  register: async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<AuthUser>>(
      '/auth/register',
      payload
    );
    return data.data;
  },

  getMe: async () => {
    const { data } = await api.get<ApiSuccessResponse<AuthUser>>('/auth/me');
    return data.data;
  },

  logout: async () => {
    await api.post('/auth/logout');
  },

  forgotPassword: async (email: string) => {
    const { data } = await api.post<ApiSuccessResponse<null>>(
      '/auth/forgot-password',
      { email }
    );
    return data;
  },

  resetPassword: async (payload: { token: string; password: string }) => {
    const { data } = await api.post<ApiSuccessResponse<null>>(
      '/auth/reset-password',
      payload
    );
    return data;
  },
};
