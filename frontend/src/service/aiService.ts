import apiClient from './api';
import type { AiStatus, ApiResponse } from '../types';

export const aiService = {
  async getStatus(): Promise<AiStatus> {
    const response = await apiClient.get<ApiResponse<AiStatus>>('/ai/status');
    return response.data.data;
  },
};

export default aiService;
