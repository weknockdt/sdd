# AI OCR Receipt Scanning — Tests

## Test Cases

### Case 1: Extract receipt data — successful
- **Input:** `ai.ocr({ imageBase64: <valid receipt image>, mimeType: "image/jpeg" })` with a clear receipt image containing 3 items, subtotal, tax, total
- **Expected:** Returns `OcrResult` with `extraction.items` containing 3 items each with name/quantity/price, non-null subtotal/tax/total, `extractionConfidence` > 0.5, empty `warnings`
- **Type:** integration

### Case 2: Extract receipt with orderId — no discrepancy
- **Input:** `ai.ocr({ imageBase64: <receipt image with total 100.00>, mimeType: "image/png", orderId: 1 })` where order 1 has `finances.business.amount = 100.00`
- **Expected:** Returns result with `orderValidation.isDiscrepant: false`, `orderValidation.discrepancyPercent` < 0.05, no discrepancy warning
- **Type:** integration

### Case 3: Extract receipt with orderId — discrepancy detected
- **Input:** `ai.ocr({ imageBase64: <receipt image with total 150.00>, mimeType: "image/png", orderId: 1 })` where order 1 has `finances.business.amount = 100.00`
- **Expected:** Returns result with `orderValidation.isDiscrepant: true`, `orderValidation.discrepancyPercent` = 0.5, warning in `warnings[]` about 50% discrepancy
- **Type:** integration

### Case 4: Extract receipt with orderId — within 5% threshold
- **Input:** `ai.ocr({ imageBase64: <receipt image with total 103.00>, mimeType: "image/png", orderId: 1 })` where order 1 has `finances.business.amount = 100.00`
- **Expected:** Returns result with `orderValidation.isDiscrepant: false`, `orderValidation.discrepancyPercent` = 0.03, no discrepancy warning
- **Type:** integration

### Case 5: Unsupported mime type
- **Input:** `ai.ocr({ imageBase64: <data>, mimeType: "image/gif" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message indicating unsupported image format
- **Type:** unit

### Case 6: Image exceeds 10MB
- **Input:** `ai.ocr({ imageBase64: <15MB base64 string>, mimeType: "image/jpeg" })`
- **Expected:** Throws `RpcError` with message indicating image exceeds 10MB limit
- **Type:** unit

### Case 7: Empty imageBase64
- **Input:** `ai.ocr({ imageBase64: "", mimeType: "image/png" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 8: Non-admin user denied
- **Input:** `ai.ocr({ imageBase64: <data>, mimeType: "image/jpeg" })` called by user with role `restaurant`
- **Expected:** Throws `RpcError` with code -32603 (forbidden)
- **Type:** unit

### Case 9: Invalid orderId — order not found
- **Input:** `ai.ocr({ imageBase64: <data>, mimeType: "image/jpeg", orderId: 99999 })`
- **Expected:** Returns extraction result with warning "Order 99999 not found for validation", no `orderValidation` object
- **Type:** integration

### Case 10: Blurry/unreadable image
- **Input:** `ai.ocr({ imageBase64: <very blurry image>, mimeType: "image/jpeg" })`
- **Expected:** Returns result with `extractionConfidence` < 0.3, most extraction fields as `null`, warning indicating low confidence
- **Type:** integration

### Case 11: Receipt with no line items (just total)
- **Input:** `ai.ocr({ imageBase64: <receipt showing only a total of $45.00>, mimeType: "image/jpeg" })`
- **Expected:** Returns `extraction.items` as empty array, `extraction.total` = 45.00, other fields as available or null
- **Type:** integration

### Case 12: Missing ANTHROPIC_API_KEY
- **Input:** `ai.ocr({ imageBase64: <data>, mimeType: "image/jpeg" })` with env var unset
- **Expected:** Throws `RpcError` with code -32603, message about missing API key
- **Type:** unit

### Case 13: Malformed Claude vision response
- **Input:** Mock Claude API to return non-JSON text for an image
- **Expected:** Returns result with `extractionConfidence: 0`, warning about parse failure, extraction fields defaulted to null/empty
- **Type:** unit

### Case 14: PNG image — successful
- **Input:** `ai.ocr({ imageBase64: <valid PNG receipt>, mimeType: "image/png" })`
- **Expected:** Returns valid `OcrResult` (format agnostic — PNG works same as JPEG)
- **Type:** integration

### Case 15: WebP image — successful
- **Input:** `ai.ocr({ imageBase64: <valid WebP receipt>, mimeType: "image/webp" })`
- **Expected:** Returns valid `OcrResult`
- **Type:** integration

### Case 16: Extraction confidence calculation
- **Input:** `ai.ocr` with a receipt where all fields are extractable
- **Expected:** `extractionConfidence` is close to 1.0; with a receipt where only total is extractable, `extractionConfidence` is lower (e.g., 0.3-0.5)
- **Type:** integration

## Edge Cases

- Receipt in a non-English language: Claude should still extract amounts and structure (numbers are universal)
- Receipt photo taken at an angle or with poor lighting: extractionConfidence should reflect the difficulty
- Multiple receipts in one image: should extract data from the most prominent/complete one and warn about multiple receipts
- Handwritten receipt: lower extraction confidence, partial data extraction expected
- Very small image (thumbnail): should warn about low resolution
- Base64 string with newlines or padding: should be handled by the SDK without pre-processing
- Order with amount = 0: discrepancy calculation should handle division by zero (use absolute difference instead)

## Results

| Case | Status | Date |
|------|--------|------|
| 1 | pending | |
| 2 | pending | |
| 3 | pending | |
| 4 | pending | |
| 5 | pending | |
| 6 | pending | |
| 7 | pending | |
| 8 | pending | |
| 9 | pending | |
| 10 | pending | |
| 11 | pending | |
| 12 | pending | |
| 13 | pending | |
| 14 | pending | |
| 15 | pending | |
| 16 | pending | |
