export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
}

export interface ErrorResponse {
  statusCode: number;
  message: string;
  errors?: Record<string, string>;
  /** Machine-readable code, e.g. ACCOUNT_LOCKED. */
  code?: string;
  /** Values that belong to the code, e.g. retryAfterSeconds. */
  details?: Record<string, unknown>;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
