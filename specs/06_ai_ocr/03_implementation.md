# AI OCR Receipt Scanning — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/shared/src/validation/ai.ts` | pending | Add aiOcrSchema |
| `packages/shared/src/types/ai.ts` | pending | Add OcrLineItem, OcrExtraction, OcrResult interfaces |
| `packages/server/src/modules/ai/ocr.service.ts` | pending | OcrService implementation |
| `packages/server/src/modules/ai/ocr.handlers.ts` | pending | RPC handler with validation and auth |
| `packages/server/src/modules/ai/index.ts` | pending | Add ocr exports |
| `packages/server/src/index.ts` | pending | Register ocr handler in ai module |
| `packages/client/src/pages/ai/OCRUpload.tsx` | pending | OCR upload UI component |
| `packages/client/src/pages/ai/AIAssistantPage.tsx` | pending | Add OCR section |

## Implementation Notes

### Step 1: Shared types and validation
Append to `packages/shared/src/types/ai.ts`:
- `OcrLineItem` with `name: string`, `quantity: number`, `price: number`
- `OcrExtraction` with `items: OcrLineItem[]`, `subtotal: number | null`, `tax: number | null`, `total: number | null`, `date: string | null`, `ticketNumber: string | null`, `paymentMethod: string | null`
- `OcrResult` with `extraction: OcrExtraction`, `extractionConfidence: number`, `warnings: string[]`, optional `orderValidation`

Append to `packages/shared/src/validation/ai.ts`:
- `aiOcrSchema`: `imageBase64` (string, min 1), `mimeType` (enum png/jpeg/webp), optional `orderId` (positive int)

### Step 2: OCR service
Create `packages/server/src/modules/ai/ocr.service.ts`:
```typescript
const DISCREPANCY_THRESHOLD = 0.05;

// extractReceipt(params):
// 1. Validate image size: Buffer.from(params.imageBase64, 'base64').length <= 10 * 1024 * 1024
//    Throw RpcError if exceeded
// 2. Call getClaudeClient().messages.create({
//      model: 'claude-sonnet-4-20250514',
//      max_tokens: 1000,
//      messages: [{
//        role: 'user',
//        content: [
//          {
//            type: 'image',
//            source: {
//              type: 'base64',
//              media_type: params.mimeType,
//              data: params.imageBase64,
//            }
//          },
//          {
//            type: 'text',
//            text: 'Extract all data from this receipt/ticket. Return JSON only with this exact structure: { "items": [{ "name": string, "quantity": number, "price": number }], "subtotal": number|null, "tax": number|null, "total": number|null, "date": string|null, "ticketNumber": string|null, "paymentMethod": string|null }. If a field cannot be determined, use null.'
//          }
//        ]
//      }]
//    })
// 3. Parse response.content[0].text as JSON (with fallback regex extraction)
// 4. Build OcrExtraction from parsed data, defaulting missing fields to null/[]
// 5. Calculate extractionConfidence based on how many fields were successfully extracted
// 6. If params.orderId provided:
//    a. Fetch order from prisma.order.findUnique({ where: { id: params.orderId } })
//    b. Compare extraction.total with order.finances.business.amount
//    c. Calculate discrepancyPercent = Math.abs(extractedTotal - orderAmount) / orderAmount
//    d. If discrepancyPercent > DISCREPANCY_THRESHOLD, add warning and set isDiscrepant: true
// 7. Return { extraction, extractionConfidence, warnings, orderValidation }
```

### Step 3: RPC handler
Create `packages/server/src/modules/ai/ocr.handlers.ts`:
- `ocrHandler`: Validate params with `aiOcrSchema`, check `ctx.user.role === 'admin'`, call `ocrService.extractReceipt(params)`, return result.

### Step 4: Register handler
Update `packages/server/src/modules/ai/index.ts` to export `ocrHandler`.
Update `packages/server/src/index.ts`:
```typescript
engine.registerModule('ai', { analyze: analyzeHandler, chat: chatHandler, ocr: ocrHandler });
```

### Step 5: OCRUpload component
Create `packages/client/src/pages/ai/OCRUpload.tsx`:
- State: `file: File | null`, `preview: string | null`, `result: OcrResult | null`, `loading: boolean`
- `handleFileSelect(file: File)`:
  1. Validate file.type is image/png, image/jpeg, or image/webp
  2. Validate file.size <= 10MB
  3. Create preview URL via `URL.createObjectURL(file)`
  4. Store file in state
- `handleScan()`:
  1. Convert file to base64 via `FileReader.readAsDataURL`, strip `data:...;base64,` prefix
  2. Call `rpc('ai.ocr', { imageBase64, mimeType: file.type, orderId: props.orderId })`
  3. Set result in state
- Render:
  - Drop zone: `div` with `onDragOver`, `onDrop` handlers, dashed border, "Drop receipt image here" text
  - Hidden `<input type="file" accept="image/png,image/jpeg,image/webp">` triggered by "Choose File" button
  - Image preview: `<img>` with max-height constraint
  - "Scan" button (disabled when no file or loading)
  - Results: editable form fields for each OcrExtraction property, line items as editable table
  - Warnings: yellow banner showing each warning string
  - Order validation: green/red banner showing match/discrepancy details
  - "Apply to Order" button: calls `props.onApply(result.extraction)` (visible only when `props.orderId` and `result` exist)

### Step 6: Integrate into AIAssistantPage
Update `packages/client/src/pages/ai/AIAssistantPage.tsx` to include an OCR tab or section with the `OCRUpload` component.

### Step 7: Validate
- Run `npx tsc --noEmit` to confirm types compile
- Test with a sample receipt image
- Verify discrepancy detection with known order amounts

## Changelog
