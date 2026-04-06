# Consortium — CRUD — Tests

## Test Cases

### Case 1: Search returns all active consortiums
- **Input:** Call `consortium.search` with no params
- **Expected:** Returns array of all consortiums where `disabledAt` is null, each with `establishmentCount` and `businessKind` relation
- **Type:** integration

### Case 2: Search filters by name
- **Input:** Call `consortium.search` with `{ search: "group" }`
- **Expected:** Returns consortiums whose name, email, phone, or contact contains "group" (case-insensitive)
- **Type:** integration

### Case 3: Search returns empty array when no matches
- **Input:** Call `consortium.search` with `{ search: "zzzzzzz" }`
- **Expected:** Returns `[]`
- **Type:** integration

### Case 4: Create consortium with all fields
- **Input:** Call `consortium.create` with `{ name: "Downtown Group", email: "dg@test.com", phone: "555-0001", contact: "John Doe", businessKindId: 1 }`
- **Expected:** Returns created row with all fields, `establishmentCount: 0`, and `businessKind` relation
- **Type:** integration

### Case 5: Create consortium with minimum fields
- **Input:** Call `consortium.create` with `{ name: "Minimal", businessKindId: 1 }`
- **Expected:** Returns created row with `email: null`, `phone: null`, `contact: null`
- **Type:** integration

### Case 6: Create with invalid businessKindId fails
- **Input:** Call `consortium.create` with `{ name: "Bad", businessKindId: 99999 }`
- **Expected:** Throws `RpcError` with validation error about invalid business kind
- **Type:** integration

### Case 7: Update consortium name
- **Input:** Call `consortium.update` with `{ id: 1, name: "Updated Name" }`
- **Expected:** Returns updated row with new name
- **Type:** integration

### Case 8: Update with non-existent id fails
- **Input:** Call `consortium.update` with `{ id: 99999, name: "Ghost" }`
- **Expected:** Throws `RpcError` with not-found error
- **Type:** integration

### Case 9: Disable consortium
- **Input:** Call `consortium.disable` with `{ id: <valid_id> }`
- **Expected:** Returns `{ success: true }`. Consortium excluded from subsequent search.
- **Type:** integration

### Case 10: Add establishment to consortium
- **Input:** Call `consortium.addEstablishment` with `{ consortiumId: 1, establishmentId: 1 }`
- **Expected:** Returns `{ success: true }`. Consortium's `establishmentCount` increases by 1.
- **Type:** integration

### Case 11: Add duplicate establishment is idempotent
- **Input:** Call `consortium.addEstablishment` with the same `consortiumId` and `establishmentId` twice
- **Expected:** Both calls return `{ success: true }`. Only one join row exists.
- **Type:** integration

### Case 12: Add non-existent establishment fails
- **Input:** Call `consortium.addEstablishment` with `{ consortiumId: 1, establishmentId: 99999 }`
- **Expected:** Throws `RpcError` with validation error about non-existent establishment
- **Type:** integration

### Case 13: Add to non-existent consortium fails
- **Input:** Call `consortium.addEstablishment` with `{ consortiumId: 99999, establishmentId: 1 }`
- **Expected:** Throws `RpcError` with validation error about non-existent consortium
- **Type:** integration

### Case 14: Remove establishment from consortium
- **Input:** Add an establishment to a consortium, then call `consortium.removeEstablishment`
- **Expected:** Returns `{ success: true }`. The join row is deleted. `establishmentCount` decreases by 1.
- **Type:** integration

### Case 15: Remove non-linked establishment is idempotent
- **Input:** Call `consortium.removeEstablishment` for an establishment not linked to the consortium
- **Expected:** Returns `{ success: true }` without error
- **Type:** integration

### Case 16: Non-admin cannot create consortium
- **Input:** Call `consortium.create` with a valid JWT where `role = "restaurant"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

### Case 17: Disabling consortium does not affect linked establishments
- **Input:** Add establishments to a consortium, then disable the consortium
- **Expected:** The linked establishments remain active and searchable. The join table rows remain.
- **Type:** integration

## Edge Cases

- Creating a consortium with an empty name should fail validation (min length 1)
- A consortium with no establishments linked: `establishmentCount` should be 0, not null or undefined
- Adding an establishment to a disabled consortium: should this be allowed? The handler should check consortium is not disabled before allowing add.
- An establishment can belong to multiple consortiums simultaneously without conflict
- Concurrent add and remove of the same establishment: eventual consistency is acceptable
- Email validation: if provided, must be valid format; if omitted or null, accepted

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
| 17 | pending | |
