export type ApiError = {
  code: string;
  details?: unknown;
};

export type ApiResponseStatus = 'success' | 'error';

export type ApiResponse<T> = {
  data: T | null;
  status: ApiResponseStatus;
  message: string;
  error: ApiError | null;
};
