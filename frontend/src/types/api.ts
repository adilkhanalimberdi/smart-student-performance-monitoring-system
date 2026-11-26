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

/** One page of a list (Spring's PagedModel, D14). */
export interface Page<T> {
  content: T[];
  page: {
    size: number;
    /** Zero-based. */
    number: number;
    totalElements: number;
    totalPages: number;
  };
}

/** Page and size of a list request; 20 rows by default, at most 100. */
export interface PageParams {
  page?: number;
  size?: number;
}
