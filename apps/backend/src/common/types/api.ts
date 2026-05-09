export type ApiError = {
  code: string;
  message: string;
};

export type ApiSuccess<T> = {
  success: true;
  data: T;
  error: null;
  meta?: Record<string, unknown>;
};

export type ApiFailure = {
  success: false;
  data: null;
  error: ApiError;
  meta?: Record<string, unknown>;
};

export type ApiEnvelope<T> = ApiSuccess<T> | ApiFailure;

export function ok<T>(data: T, meta?: Record<string, unknown>): ApiSuccess<T> {
  return {
    success: true,
    data,
    error: null,
    meta
  };
}

export function fail(
  code: string,
  message: string,
  meta?: Record<string, unknown>
): ApiFailure {
  return {
    success: false,
    data: null,
    error: { code, message },
    meta
  };
}
