export interface IPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface IErrorSource {
  path: string;
  message: string;
}

export interface IApiResponse<T> {
  statusCode?: number;
  success?: boolean;
  message: string;
  data?: T;
  meta?: IPaginationMeta;
}