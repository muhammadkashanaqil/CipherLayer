import type { ActivitySummary, RecentActivity } from "./types";
import type {
  CaesarResult, FrequencyResult, GenerateRequest, GenerateResponse, HillRequest, HillResult, Sample,
  TranspositionResult, VigenereResult,
} from "./lab-types";
import type { Trace, VisualizeRequest } from "./trace";
import type { CiphersResponse, DbHealthResponse, DownloadResult, HealthResponse, InspectResponse } from "./types";

/** Backend address. Set VITE_API_URL in frontend/.env.local (dev) or in Vercel's settings (production). */
export const API_URL: string = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

/** Every backend error has the shape {detail, code}; this class carries both plus the HTTP status. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST";
  body?: BodyInit | null;
  headers?: Record<string, string>;
  /** Abort after this many milliseconds (default 20 s). */
  timeoutMs?: number;
}

async function toApiError(res: Response): Promise<ApiError> {
  try {
    const data = await res.json();
    if (data && typeof data.detail === "string") {
      return new ApiError(res.status, typeof data.code === "string" ? data.code : "error", data.detail);
    }
  } catch {
    /* body was not JSON */
  }
  return new ApiError(res.status, "http_error", `The server answered with an error (${res.status}).`);
}

/** Low-level request. Returns the Response for 2xx, throws ApiError otherwise. */
export async function rawRequest(path: string, options: RequestOptions = {}): Promise<Response> {
  const { method = "GET", body = null, headers, timeoutMs = 20_000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { method, body, headers, signal: controller.signal });
  } catch (err) {
    if ((err as { name?: string } | null)?.name === "AbortError") {
      throw new ApiError(0, "timeout", "The server took too long to respond. Please try again.");
    }
    throw new ApiError(0, "network_error", "Cannot reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw await toApiError(res);
  return res;
}

export async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await rawRequest(path, options);
  return (await res.json()) as T;
}

/** JSON POST helper used by the Visualizer and the Lab. */
export function postJson<T>(path: string, payload: unknown, options: RequestOptions = {}): Promise<T> {
  return requestJson<T>(path, {
    ...options,
    method: "POST",
    body: JSON.stringify(payload),
    headers: { "Content-Type": "application/json", ...options.headers },
  });
}


// ---------------------------------------------------------------- file uploads (XMLHttpRequest = real upload progress)

export interface UploadOptions {
  /** Called while the file is being sent. */
  onUploadProgress?: (loaded: number, total: number) => void;
  /** Cancel the request (e.g. a Cancel button). */
  signal?: AbortSignal;
  /** Abort after this many milliseconds (default 2 minutes: covers a cold start plus a 5 MB file). */
  timeoutMs?: number;
}

interface UploadResponse {
  blob: Blob;
  header: (name: string) => string | null;
}

function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") return blob.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

async function blobToApiError(status: number, blob: Blob | null): Promise<ApiError> {
  try {
    if (blob) {
      const data = JSON.parse(await readBlobText(blob));
      if (data && typeof data.detail === "string") {
        return new ApiError(status, typeof data.code === "string" ? data.code : "error", data.detail);
      }
    }
  } catch {
    /* not JSON */
  }
  return new ApiError(status, "http_error", `The server answered with an error (${status}).`);
}

function xhrPost(path: string, form: FormData, options: UploadOptions = {}): Promise<UploadResponse> {
  const { onUploadProgress, signal, timeoutMs = 120_000 } = options;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiError(0, "aborted", "Cancelled."));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}${path}`);
    xhr.responseType = "blob";
    xhr.timeout = timeoutMs;

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onUploadProgress?.(e.loaded, e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ blob: xhr.response as Blob, header: (n) => xhr.getResponseHeader(n) });
      } else {
        blobToApiError(xhr.status, xhr.response as Blob | null).then(reject);
      }
    };
    xhr.onerror = () => reject(new ApiError(0, "network_error", "Cannot reach the server. Check your connection and try again."));
    xhr.ontimeout = () => reject(new ApiError(0, "timeout", "The server took too long to respond. Please try again."));
    xhr.onabort = () => reject(new ApiError(0, "aborted", "Cancelled."));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });

    xhr.send(form);
  });
}

/** Extracts the file name from a Content-Disposition header (RFC 5987 UTF-8 form preferred). */
export function parseContentDisposition(header: string | null): string | null {
  if (!header) return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      /* fall through to the plain form */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : null;
}

function splitSequence(value: string | null): string[] {
  return value ? value.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

export const api = {
  /** Wakes the (free-tier) server. The first call after idle can take about a minute. */
  health: (options: RequestOptions = {}) => requestJson<HealthResponse>("/api/health", { timeoutMs: 75_000, ...options }),
  healthDb: () => requestJson<DbHealthResponse>("/api/health/db"),
  activitySummary: () => requestJson<ActivitySummary>("/api/activity/summary"),
  activityRecent: () => requestJson<RecentActivity>("/api/activity/recent?limit=20"),
  ciphers: () => requestJson<CiphersResponse>("/api/ciphers"),

  /** Step-by-step trace of one classical cipher on a short text. */
  visualize: (payload: VisualizeRequest) => postJson<Trace>("/api/visualize", payload),

  /** Cryptanalysis Lab (attacks on the classical ciphers). */
  lab: {
    samples: () => requestJson<{ samples: Sample[] }>("/api/analysis/samples"),
    generate: (payload: GenerateRequest) => postJson<GenerateResponse>("/api/analysis/generate", payload),
    frequency: (text: string) => postJson<FrequencyResult>("/api/analysis/frequency", { text }),
    caesar: (ciphertext: string) => postJson<CaesarResult>("/api/analysis/caesar", { ciphertext }),
    vigenere: (ciphertext: string, options: { key_length?: number; max_key_length?: number } = {}) =>
      postJson<VigenereResult>("/api/analysis/vigenere", { ciphertext, ...options }),
    hill: (payload: HillRequest) => postJson<HillResult>("/api/analysis/hill", payload),
    /** Searches every column order: can take several seconds. */
    transposition: (ciphertext: string, max_key_length = 8) =>
      postJson<TranspositionResult>("/api/analysis/transposition", { ciphertext, max_key_length }, { timeoutMs: 90_000 }),
  },

  /** Encrypt a file. Resolves with the .clyr file. */
  async encrypt(file: File, password: string, sequence: string[], options: UploadOptions = {}): Promise<DownloadResult> {
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("password", password);
    form.append("sequence", JSON.stringify(sequence));
    const res = await xhrPost("/api/encrypt", form, options);
    const used = splitSequence(res.header("X-CipherLayer-Sequence"));
    return {
      blob: res.blob,
      filename: parseContentDisposition(res.header("Content-Disposition")) ?? `${file.name}.clyr`,
      mime: "application/octet-stream",
      sequence: used.length ? used : sequence,
    };
  },

  /** Decrypt a .clyr file. Resolves with the original file. */
  async decrypt(file: File, password: string, options: UploadOptions = {}): Promise<DownloadResult> {
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("password", password);
    const res = await xhrPost("/api/decrypt", form, options);
    return {
      blob: res.blob,
      filename: parseContentDisposition(res.header("Content-Disposition")) ?? "decrypted-file",
      mime: res.header("X-CipherLayer-Mime") || "application/octet-stream",
      sequence: splitSequence(res.header("X-CipherLayer-Sequence")),
    };
  },

  /**
   * Which ciphers were used? Only the first bytes of the file are sent (the header is all the server needs),
   * up to 256 bytes, which may include all of a small file.
   */
  async inspect(file: File): Promise<InspectResponse> {
    const form = new FormData();
    form.append("file", file.slice(0, 256), "header.bin");
    const res = await xhrPost("/api/inspect", form, { timeoutMs: 75_000 });
    return JSON.parse(await readBlobText(res.blob)) as InspectResponse;
  },
};

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong.";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
