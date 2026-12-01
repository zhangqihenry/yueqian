export type BatchType = 'read' | 'study' | 'sign';
export type BatchStatus = 'active' | 'paused';
export type FileKind = 'pdf' | 'office' | 'text' | 'image' | 'video' | 'audio' | 'other';

export interface FileInfo {
  id: string;
  name: string;
  ext: string;
  size: number;
  kind: FileKind;
  preview: 'none' | 'pending' | 'ready' | 'failed';
}

export interface Batch {
  id: string;
  title: string;
  description: string;
  type: BatchType;
  status: BatchStatus;
  createdAt: number;
  fileCount: number;
  confirmCount: number;
  files?: FileInfo[];
}

export interface Confirmation {
  id: number;
  name: string;
  employeeNo: string;
  department: string;
  createdAt: number;
}

export interface Meta {
  siteName: string;
  departments: string[];
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(url: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? 'GET',
      headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, '无法连接服务器，请检查网络');
  }
  if (!res.ok) {
    let message = '服务器出现错误，请稍后再试';
    try {
      message = (await res.json()).error || message;
    } catch {
      /* 响应体不是 JSON 时使用默认提示 */
    }
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : '操作失败，请重试');

let metaPromise: Promise<Meta> | null = null;
export function loadMeta(force = false) {
  if (!metaPromise || force) {
    metaPromise = api<Meta>('/api/meta').catch((error) => {
      metaPromise = null;
      throw error;
    });
  }
  return metaPromise;
}

export interface FontInfo {
  name: string;
  size: number;
  families: string[];
}

export interface FontState {
  available: boolean;
  fonts: FontInfo[];
  exts: string[];
  maxMb: number;
}

export const uploadFile = (batchId: string, file: File, onProgress: (ratio: number) => void) =>
  uploadTo<FileInfo>(`/api/admin/batches/${batchId}/files`, file, onProgress);

/** 带进度回调的单文件上传 */
export function uploadTo<T>(url: string, file: File, onProgress: (ratio: number) => void) {
  return new Promise<T>((resolve, reject) => {
    const form = new FormData();
    form.append('filename', file.name);
    form.append('file', file, file.name);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      let data: any = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* 忽略 */
      }
      if (xhr.status >= 200 && xhr.status < 300 && data) resolve(data as T);
      else reject(new ApiError(xhr.status, data?.error || '上传失败，请重试'));
    };
    xhr.onerror = () => reject(new ApiError(0, '上传中断，请检查网络'));
    xhr.send(form);
  });
}

export const rawUrl = (file: FileInfo) => `/api/files/${file.id}/raw`;
export const downloadUrl = (file: FileInfo) => `/api/files/${file.id}/raw?download`;
export const previewUrl = (file: FileInfo) => `/api/files/${file.id}/preview`;
