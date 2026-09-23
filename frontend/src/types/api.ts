export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
}

export interface ErrorResponse {
  statusCode: number;
  message: string;
  errors?: Record<string, string>;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
