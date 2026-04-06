// JSON-RPC 2.0 Types
export interface JsonRpcRequest {
  jsonrpc: '2.0';
  method: string;
  params?: Record<string, unknown> | unknown[];
  id: string | number;
}

export interface JsonRpcResponse<T = unknown> {
  jsonrpc: '2.0';
  result?: T;
  error?: JsonRpcError;
  id: string | number | null;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcBatchRequest extends Array<JsonRpcRequest> {}
export interface JsonRpcBatchResponse extends Array<JsonRpcResponse> {}

// Standard JSON-RPC 2.0 Error Codes
export const RPC_ERRORS = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  // Custom application errors
  UNAUTHORIZED: -32001,
  FORBIDDEN: -32002,
  NOT_FOUND: -32003,
  VALIDATION_ERROR: -32004,
  CONFLICT: -32005,
  RATE_LIMITED: -32006,
} as const;

// Business Kind Codes (from legacy)
export enum BusinessKindCode {
  ON_DEMAND = 100,
  EXCLUSIVE = 200,
  CATERING = 300,
  ON_ROUTE = 400,
}

// Order Status Codes (from legacy)
export enum OrderStatus {
  PROCESSING = 400,
  REVIEWED = 500,
  INVOICED = 600,
  // Canceled = BusinessKindCode + 1000
}

export function getCanceledStatus(businessKind: BusinessKindCode): number {
  return businessKind + 1000;
}

// Adjustment Types
export enum AdjustmentType {
  ADDITIONAL = 0,
  DISCOUNT = 1,
}

// User Roles
export enum UserRole {
  ADMIN = 'admin',
  RESTAURANT = 'restaurant',
  DRIVER = 'driver',
}

// Pagination
export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Common entity fields
export interface AuditFields {
  createdAt: string;
  createdBy: string;
  updatedAt?: string | null;
  updatedBy?: string | null;
  disabledAt?: string | null;
  disabledBy?: string | null;
}

// Finance calculation types
export interface OrderFinances {
  business: {
    amount: number;
    fee: number;
    feeOutTown: number;
    feeKK: number;
    onDemand?: { fee: number; feeOnline: number; feeReposition: number };
    exclusive?: { fee: number; feeOnline: number; feeReposition: number };
    catering?: {
      person?: { feeCateringPerson: number; personAdditional: number; active: boolean };
      brake?: { feeBrake: number; feeOutOfRange: number; feeDriverMinimum: number; active: boolean; brakes: CateringBrake[] };
    };
    onRoute?: { fee: number };
  };
  driver: {
    feeDriver: number;
    compensation: number;
    minimumEarning: number;
    feeDriverBase: number;
    feeDriverOutTown: number;
  };
}

export interface CateringBrake {
  minAmount: number;
  maxAmount: number;
  feeBrake: number;
  feeDriverBrake: number;
}

// Invoice balance states
export enum InvoiceBalanceState {
  OWED = 'INVOICE_TO_PAY',       // Balance > 0
  CREDIT = 'ACCOUNT_RECEIVABLE', // Balance < 0
  SETTLED = 'SETTLED',           // Balance = 0
}

// AI Analysis types
export interface AIAnalysisRequest {
  type: 'anomaly_detection' | 'financial_summary' | 'trend_analysis' | 'fee_optimization' | 'driver_performance';
  params: Record<string, unknown>;
}

export interface AIAnalysisResult {
  type: string;
  summary: string;
  insights: string[];
  recommendations: string[];
  data?: Record<string, unknown>;
  confidence: number;
}
