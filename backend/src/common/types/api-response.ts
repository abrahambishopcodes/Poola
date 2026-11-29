export type ApiError = {
  code: string;
  details?: unknown;
};

export type ApiResponse<T> = {
  data: T | null;
  status: number;
  message: string;
  error: ApiError | null;
};
