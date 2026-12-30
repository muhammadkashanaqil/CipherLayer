// Shapes returned by the CipherLayer backend.

export interface Cipher {
  id: number;
  name: string;
  display_name: string;
  description: string;
  key_help: string;
  /** true if the cipher can be used in the file-encryption sequence */
  file_mode: boolean;
}

export interface Limits {
  max_file_bytes: number;
  min_password_chars: number;
  max_password_chars: number;
  max_sequence: number;
  max_trace_chars: number;
}

export interface CiphersResponse {
  ciphers: Cipher[];
  limits: Limits;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

export interface DbHealthResponse {
  enabled: boolean;
  connected: boolean;
}

export interface InspectResponse {
  version: number;
  /** cipher names in the order they were applied during encryption */
  sequence: string[];
  size_bytes: number;
}

/** A file produced by the server (an encrypted .clyr file or a decrypted original). */
export interface DownloadResult {
  blob: Blob;
  filename: string;
  mime: string;
  /** cipher names, in encryption order */
  sequence: string[];
}

export interface UsageStatistics {
  enabled: true;
  total_operations: number;
  success_rate: number | null;
  last_24h: number;
  by_operation: Record<string, number>;
  avg_duration_ms: Record<string, number>;
  errors_by_code: Record<string, number>;
  cipher_usage: Record<string, number>;
  cipher_usage_note: string;
}
export type ActivitySummary = UsageStatistics | { enabled: false };

export interface Operation {
  time: string;
  operation: string;
  cipher_sequence: string[] | null;
  file_size_bytes: number | null;
  duration_ms: number | null;
  success: boolean;
  error_code: string | null;
}

// The page only displays operation metadata, never experiment payloads.
export interface RecentActivity {
  enabled: boolean;
  operations: Operation[];
}
