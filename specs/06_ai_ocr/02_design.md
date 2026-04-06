# AI OCR Receipt Scanning — Design

## Technical Decisions

**Claude vision API for OCR instead of dedicated OCR libraries**
We use Claude's native vision capabilities (image content blocks in the messages API) rather than a dedicated OCR library like Tesseract.js or a third-party OCR service (Google Vision, AWS Textract). Claude's vision model can both read text and understand document structure, returning semantically meaningful fields (item names, prices, totals) rather than raw text that would require additional parsing. This reduces the number of external dependencies and leverages the existing Claude API integration. The trade-off is higher per-request cost compared to dedicated OCR, but receipt scanning is a low-frequency operation.

**Base64 image transport via JSON-RPC**
Images are sent as base64-encoded strings within the JSON-RPC params rather than using multipart form uploads. This keeps the API consistent with the JSON-RPC 2.0 protocol used throughout the application. The 10MB limit on the Express body parser accommodates base64-encoded images up to approximately 7.5MB in original size, which is more than sufficient for receipt photos. The client strips the `data:` URI prefix before sending to reduce payload size slightly.

**Order validation with configurable discrepancy threshold**
When an `orderId` is provided, the extracted total is compared against the order's `finances.business.amount`. The 5% threshold is stored as a named constant (`DISCREPANCY_THRESHOLD = 0.05`) rather than hardcoded in the comparison logic, making it easy to adjust. Discrepancies are reported as warnings rather than errors — the extraction result is still returned, and the user decides whether to act on the warning. This non-blocking approach accommodates legitimate variations (rounding, tip differences).

**Structured extraction prompt with explicit JSON schema**
The Claude prompt includes the exact JSON schema expected in the response, with field descriptions and type annotations. This produces reliable structured output. If Claude returns partial data (e.g., cannot read the date), the missing fields are set to `null` rather than omitted, so the client always receives a consistent shape.

## Interfaces

```typescript
// packages/shared/src/validation/ai.ts (append to existing)

export const aiOcrSchema = z.object({
  imageBase64: z.string().min(1),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  orderId: z.number().int().positive().optional(),
});

export type AiOcrParams = z.infer<typeof aiOcrSchema>;
```

```typescript
// packages/shared/src/types/ai.ts (append to existing)

export interface OcrLineItem {
  name: string;
  quantity: number;
  price: number;
}

export interface OcrExtraction {
  items: OcrLineItem[];
  subtotal: number | null;
  tax: number | null;
  total: number | null;
  date: string | null;
  ticketNumber: string | null;
  paymentMethod: string | null;
}

export interface OcrResult {
  extraction: OcrExtraction;
  extractionConfidence: number;
  warnings: string[];
  orderValidation?: {
    orderId: number;
    orderAmount: number;
    extractedTotal: number;
    discrepancyPercent: number;
    isDiscrepant: boolean;
  };
}
```

```typescript
// packages/server/src/modules/ai/ocr.service.ts

import { AiOcrParams, OcrResult } from '@finanzas/shared';

export interface OcrService {
  extractReceipt(params: AiOcrParams): Promise<OcrResult>;
}
```

```typescript
// packages/server/src/modules/ai/ocr.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export const ocrHandler: RpcHandler;

// Registration: engine.registerModule('ai', { analyze, chat, ocr: ocrHandler })
```

```typescript
// packages/client/src/pages/ai/OCRUpload.tsx

export interface OCRUploadProps {
  orderId?: number;
  onApply?: (extraction: OcrExtraction) => void;
}

// OCRUpload component:
// - Drag-and-drop zone with file picker fallback
// - Image preview after selection
// - "Scan" button triggers ai.ocr RPC
// - Results displayed as editable form fields
// - "Apply to Order" button calls onApply callback
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/shared/src/validation/ai.ts` | modify | Add aiOcrSchema |
| `packages/shared/src/types/ai.ts` | modify | Add OcrLineItem, OcrExtraction, OcrResult interfaces |
| `packages/server/src/modules/ai/ocr.service.ts` | create | OcrService: sends image to Claude vision, parses extraction, validates against order |
| `packages/server/src/modules/ai/ocr.handlers.ts` | create | RPC handler wrapping OcrService with validation and auth |
| `packages/server/src/modules/ai/index.ts` | modify | Add ocr handler to barrel exports |
| `packages/server/src/index.ts` | modify | Register ocr handler in ai module |
| `packages/client/src/pages/ai/OCRUpload.tsx` | create | Drag-and-drop image upload, preview, scan, results display |
| `packages/client/src/pages/ai/AIAssistantPage.tsx` | modify | Add OCR tab/section to the AI assistant page |

## Discarded Alternatives

**Tesseract.js for client-side OCR**
Running OCR entirely in the browser with Tesseract.js was considered for zero API cost and instant results. This was rejected because Tesseract produces raw text without semantic understanding — it cannot distinguish item names from prices or identify the total line. We would need extensive post-processing regex/heuristics that vary by receipt format. Claude's vision model handles the full pipeline (OCR + semantic extraction) in a single call with much higher accuracy on diverse receipt formats.

**Multipart file upload instead of base64**
Uploading images as multipart form data was considered for more efficient binary transport. This was rejected because it would require a separate HTTP endpoint outside the JSON-RPC 2.0 protocol, breaking the architectural consistency. The base64 overhead (~33% size increase) is acceptable given the 10MB body limit and the low frequency of OCR operations. Keeping everything within JSON-RPC simplifies the client implementation and auth handling.

**Persisting extracted receipts to the database**
Storing OCR results and original images in a receipts table was considered for audit trails. This was rejected for the initial implementation because it introduces significant storage requirements (images are large), requires blob storage or a separate file service, and the primary use case is immediate data entry assistance rather than historical review. If persistence is needed later, only the extracted JSON would be stored, not the original image.
