import { api } from '@/lib/axios';
import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  Role,
  UserItem,
} from '@/types/api';

export interface UsersQuery {
  page?: number;
  limit?: number;
  search?: string;
  role?: Role | '';
  isActive?: 'true' | 'false' | '';
}

export const usersApi = {
  getAll: async (params: UsersQuery = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<ApiPaginatedResponse<UserItem>>('/users', {
      params: cleanParams,
    });
    return data;
  },

  getById: async (id: string) => {
    const { data } = await api.get<ApiSuccessResponse<UserItem>>(`/users/${id}`);
    return data.data;
  },

  create: async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role: Role;
  }) => {
    const { data } = await api.post<ApiSuccessResponse<UserItem>>('/users', payload);
    return data.data;
  },

  update: async (
    id: string,
    payload: { name?: string; phone?: string; avatarUrl?: string }
  ) => {
    const { data } = await api.patch<ApiSuccessResponse<UserItem>>(
      `/users/${id}`,
      payload
    );
    return data.data;
  },

  changeRole: async (id: string, role: Role) => {
    const { data } = await api.patch<ApiSuccessResponse<UserItem>>(
      `/users/${id}/role`,
      { role }
    );
    return data.data;
  },

  toggleActive: async (id: string) => {
    const { data } = await api.patch<ApiSuccessResponse<UserItem>>(
      `/users/${id}/toggle-active`
    );
    return data.data;
  },

  delete: async (id: string) => {
    await api.delete(`/users/${id}`);
  },
};
