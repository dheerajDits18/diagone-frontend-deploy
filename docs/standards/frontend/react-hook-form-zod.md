## React Hook Form + Zod Standards

### Setup and Configuration

#### Form Provider Pattern

- Use `FormProvider` for complex forms with nested components
- Use individual `useForm` hooks for simple forms
- Always pair with Zod for validation using `zodResolver`

### Zod Schema Patterns

#### Basic Validation

- Use `z.string()` with `.min()`, `.max()`, `.trim()` for string validation
- Use `z.string().email()` for email validation
- Use `z.number()` with `.min()`, `.max()` for number validation
- Use `.optional()` for optional fields, `.nullable()` for nullable fields

#### Complex Schemas

- Use nested `z.object()` for nested object structures
- Use `z.array()` with validators for array fields
- Use `z.enum()` for union types with specific values
- Use `.refine()` for conditional validation logic
- Compose schemas by reusing smaller schemas

#### Custom Validations

- Use `.regex()` for pattern matching (passwords, zip codes, etc.)
- Use `.refine()` with async functions for server-side validation
- Provide clear, user-friendly error messages

### React Hook Form Patterns

#### Form Registration

- Use `register()` for basic input registration
- Pass validation options directly to `register()` when not using Zod
- Use `onChange` handlers within `register()` for custom logic

#### Controlled Components (shadcn/ui)

- Use `FormField`, `FormControl`, `FormItem`, `FormLabel`, `FormMessage` from shadcn/ui
- Use `render` prop pattern with `FormField` for controlled inputs
- Always pair with React Hook Form's `control` prop
- **Always use Combobox for all dropdown fields** — never use the Select component in forms. This is mandatory for consistent UX across the application (see Combobox Integration below)

#### Form State Management

- Access `formState` for errors, isDirty, isValid, isSubmitting, touchedFields, dirtyFields
- Use `watch()` to watch field values
- Use `setValue()` to set field values programmatically
- Use `getValues()` to get current form values
- Use `reset()` to reset form to default values
- Use `trigger()` to manually trigger validation

### Advanced Patterns

#### Form with Server Actions

- Use `useActionState` hook with Server Actions
- Convert form data to `FormData` when needed
- Handle server-side errors appropriately

#### Dynamic Forms

- Use `useFieldArray` for dynamic form fields
- Manage array of fields with `append()`, `remove()`, and `update()`
- Use proper keys for array items

#### Form with TanStack Query (Add/Edit Modal Pattern)

Integrate forms with TanStack Query mutations using `mutateAsync`:

```typescript
const { mutateAsync: createEntity, isPending: isCreating } = useCreateEntity();
const { mutateAsync: updateEntity, isPending: isUpdating } = useUpdateEntity();
const isEditMode = !!entity;

const onSubmit = (data: FormValues) => {
  if (isEditMode) {
    const changedData = getChangedFields(data);
    if (Object.keys(changedData).length === 0) { handleClose(); return; }
    updateEntity({ id: entity.id, data: changedData }).then(() => handleClose());
  } else {
    createEntity(data).then(() => handleClose());
  }
};

const isPending = isEditMode ? isUpdating : isCreating;
```

**Key points:**
- Use `mutateAsync` (not `mutate`) to get Promise-based flow with `.then()`
- Destructure `isPending` from each mutation separately (`isCreating`, `isUpdating`)
- Errors propagate to the hook's `onError` callback automatically (toast handled there)
- No try/catch or inline error handling needed in the modal

#### API Payload Rules — STRICT ENFORCEMENT

These rules apply to **every** form submission payload (create AND update):

##### 1. Create mode — omit unfilled optional fields from the payload

When a user leaves an optional field empty, **omit that key entirely** from the payload. Only include required fields unconditionally; optional fields are added only when the user has filled them in.

Never send `undefined` — it serializes as `"$undefined"` in the request body.

```typescript
// CORRECT — omit empty optional fields, include only filled ones
function assignIfFilled(
  target: Record<string, unknown>,
  key: string,
  value: string | undefined,
): void {
  if (value && value.length > 0) {
    target[key] = value;
  }
}

function buildPayload(values: FormValues): CreateEntityPayload {
  const payload: Record<string, unknown> = {
    name: values.name,           // required: always included
    status: values.status,       // required: always included
    activityNote: values.activityNote, // required: always included
  };

  assignIfFilled(payload, "contractNumber", values.contractNumber);
  assignIfFilled(payload, "email", values.email);
  assignIfFilled(payload, "phone", values.phone);

  return payload as unknown as CreateEntityPayload;
}

// WRONG — sending undefined
const payload = {
  name: values.name,
  contractNumber: values.contractNumber || undefined, // NEVER — sends "$undefined"
};

// WRONG — sending null for unfilled optional fields
const payload = {
  name: values.name,
  contractNumber: values.contractNumber || null, // OUTDATED — omit the key instead
};
```

Payload TypeScript interfaces MUST use optional markers so keys can be omitted:

```typescript
interface CreateEntityPayload {
  name: string;                    // required — always present
  contractNumber?: string | null;  // optional — omitted when empty, string when filled
}
```

##### 2. Edit mode — send only changed fields (union-key diff)

When updating an entity, build a base payload from the existing entity using the **same omit-if-empty approach**, then compare using a **union of both key sets** to detect additions, removals, and value changes:

```typescript
// Build base payload — only include optional fields that have values
const editBasePayload = useMemo(() => {
  if (!existingEntity) return undefined;
  const base: Record<string, unknown> = {
    name: existingEntity.name,
    status: existingEntity.status,
    activityNote: "",
  };
  const optionalFields: Record<string, string | null | undefined> = {
    contractNumber: existingEntity.contractNumber,
    email: existingEntity.email,
    phone: existingEntity.phone,
  };
  for (const [key, value] of Object.entries(optionalFields)) {
    if (value) {
      base[key] = value;
    }
  }
  return base as unknown as CreatePayload;
}, [existingEntity]);

// Diff using union of keys from both old and new payloads
const getChangedFields = (payload: CreatePayload): Partial<UpdatePayload> => {
  if (!editBasePayload) return payload;
  const changed: Record<string, unknown> = {};
  const allKeys = new Set([
    ...Object.keys(payload),
    ...Object.keys(editBasePayload),
  ]) as Set<keyof CreatePayload>;

  for (const key of allKeys) {
    if (NON_UPDATABLE_KEYS.has(key)) continue;
    const newVal = payload[key];
    const oldVal = editBasePayload[key];
    if (newVal !== oldVal) {
      changed[key] = newVal ?? null; // send null when user clears a previously filled field
    }
  }
  return changed as Partial<UpdatePayload>;
};

// In handleSubmit:
if (isEditMode) {
  const changedFields = getChangedFields(payload);
  if (Object.keys(changedFields).length === 0) {
    onOpenChange(false); // no changes — close without API call
    return;
  }
  await updateEntity(changedFields as UpdatePayload, { onSuccess: ... });
}
```

**Why union-key diff?** Because both payloads omit empty optional fields, a field present in the old payload but absent in the new means the user cleared it (send `null`). A field absent in the old but present in the new means the user filled a new value (send the value).

##### 3. Non-updatable fields MUST be excluded from edit payloads

Fields that the API does not allow updating (e.g., `clientId`, `taxId`, `payerId`) MUST be excluded from edit payloads. Define a `Set` of non-updatable keys and skip them in `getChangedFields`. Additionally, disable these fields in the form UI during edit mode.

##### Mandatory Checklist (verify EVERY modal/form submission)

- [ ] Create mode: required fields always present, optional fields omitted when empty
- [ ] `assignIfFilled()` helper used to conditionally add optional fields
- [ ] Never send `undefined` — omit the key or send `null` (edit clear case)
- [ ] Payload interfaces use `?` with `string | null` for optional fields
- [ ] Edit mode builds base payload with same omit-if-empty approach
- [ ] Edit mode computes diff using union of old and new key sets
- [ ] If no fields changed in edit mode, modal closes without API call
- [ ] Non-updatable fields excluded from edit payload
- [ ] Non-updatable fields disabled in form UI during edit mode

##### VIOLATIONS — Reject these patterns immediately

- `fieldName: value || undefined` — sends `"$undefined"` in JSON
- `fieldName: value || null` in create payloads — omit the key instead
- Sending full payload in edit mode instead of changed fields only
- Including non-updatable fields (like IDs) in PATCH payloads
- Comparing only new-payload keys in edit diff (misses cleared fields)

#### Edit-Mode Form Pre-fill

Use `useEffect` to reset form values when the entity prop changes:

```typescript
useEffect(() => {
  if (entity) {
    form.reset({
      fieldA: entity.fieldA,
      fieldB: entity.fieldB,
      // map all entity fields to form shape
    });
  } else {
    form.reset(DEFAULT_VALUES);
  }
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [entity]);
```

**Key points:**
- Only depend on `entity` (not `form`) in the dependency array to avoid infinite loops
- Add the eslint-disable comment for `react-hooks/exhaustive-deps`
- Reset to `DEFAULT_VALUES` when `entity` is null (Add mode)

#### Edit-Mode Changed-Fields-Only Updates

When editing, build a base payload from the existing entity using the same omit-if-empty approach as create mode, then compute a diff using a **union of keys** from both old and new payloads. This correctly detects when a user clears a previously filled field (key disappears from new payload) or fills a previously empty field (key appears in new payload).

```typescript
const getChangedFields = (
  payload: CreatePayload,
  editBasePayload: CreatePayload,
  nonUpdatableKeys: Set<string>,
): Partial<UpdatePayload> => {
  const changed: Record<string, unknown> = {};
  const allKeys = new Set([
    ...Object.keys(payload),
    ...Object.keys(editBasePayload),
  ]) as Set<keyof CreatePayload>;

  for (const key of allKeys) {
    if (nonUpdatableKeys.has(key)) continue;
    const newVal = payload[key];
    const oldVal = editBasePayload[key];
    if (Array.isArray(newVal) && Array.isArray(oldVal)) {
      if (JSON.stringify([...newVal].sort()) !== JSON.stringify([...oldVal].sort())) {
        changed[key] = newVal;
      }
    } else if (newVal !== oldVal) {
      changed[key] = newVal ?? null; // send null when user clears a previously filled field
    }
  }
  return changed as Partial<UpdatePayload>;
};
```

If no fields changed, close the modal without making an API call.

#### Combobox Integration for Searchable Dropdowns

Use the Combobox component from `@/components/ui/combobox` for dropdown fields that need search and clear functionality:

```tsx
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";

interface OptionItem {
  value: string;
  label: string;
}

// Helper to find selected option from ID value
const findOption = (
  options: OptionItem[],
  value: string | undefined,
): OptionItem | null => {
  if (!value) return null;
  return options.find((opt) => opt.value === value) || null;
};

// Transform API data to options format
const options: OptionItem[] = apiData.map((item) => ({
  value: item.id,
  label: item.name,
}));

// Inside FormField render
<FormField
  control={form.control}
  name="fieldName"
  render={({ field }) => (
    <FormItem className="flex flex-col">
      <FormLabel>Field Label</FormLabel>
      <Combobox<OptionItem>
        items={options}
        itemToStringValue={(item) => item?.label ?? ""}
        value={findOption(options, field.value ?? "")}
        onValueChange={(item) => field.onChange(item?.value ?? "")}
        disabled={isLoading}
      >
        <ComboboxInput
          placeholder={isLoading ? "Loading..." : "Select..."}
          showClear={!!field.value}
          disabled={isLoading}
        />
        <ComboboxContent>
          <ComboboxEmpty>No results found</ComboboxEmpty>
          <ComboboxList>
            {(item) => (
              <ComboboxItem key={item.value} value={item}>
                {item.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FormMessage />
    </FormItem>
  )}
/>;
```

**Key Integration Points:**

- `value`: Use `findOption()` to convert form's ID value to option object. Pass `field.value ?? ""` so the combobox always receives a string (components typically normalize `""` to no selection internally).
- `onValueChange`: Extract `item?.value` (the ID) when setting form value. **Use empty string for cleared state:** `field.onChange(item?.value ?? "")` — do not use `null`. Zod schemas use `z.string()` or `z.string().optional()`; storing `null` when the user clears (via backspace or clear icon) causes "Invalid input: expected string, received null". Using `""` keeps backspace and clear icon behavior consistent and yields the correct validation message (e.g. "Role is required").
- `showClear`: Conditionally show based on `!!field.value`
- `disabled`: Disable during loading states
- `itemToStringValue`: Required for object items to enable search functionality

#### MultiSelectCombobox Integration (Array Fields)

For form fields with `z.array(z.string())` schema (multi-select), use `MultiSelectCombobox`:

```tsx
import { MultiSelectCombobox, type MultiSelectOption } from '@/components/shared/multi-select-combobox';

// Memoize options transformation
const options: MultiSelectOption[] = useMemo(
  () => items.map((item) => ({ value: item.id, label: item.name })),
  [items],
);

// Inside FormField for array field
<FormField
  control={form.control}
  name="itemIds" // z.array(z.string())
  render={({ field, fieldState }) => (
    <FormItem>
      <FormLabel>Items</FormLabel>
      <FormControl>
        <MultiSelectCombobox
          options={options}
          value={field.value}       // string[] from form
          onChange={field.onChange}   // updates string[] directly
          placeholder={isLoading ? 'Loading...' : 'Select items...'}
          emptyMessage={isLoading ? 'Loading...' : 'No items found'}
          disabled={isLoading}
          error={!!fieldState.error}
        />
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

**Key points:**
- Use `fieldState` (not just `field`) from render to access `fieldState.error`
- `value` and `onChange` work directly with `string[]` — no transformation needed
- Use `useMemo` for the options array to avoid re-renders
- Use `error` prop for visual error state on validation failure

#### Cross-Field Validation with superRefine

When at least one of multiple array fields must be non-empty, use `superRefine` to show errors on all related fields:

```typescript
export const schema = z.object({
  fieldA: z.array(z.string()),
  fieldB: z.array(z.string()),
  // ... other fields
}).superRefine((data, ctx) => {
  if (data.fieldA.length === 0 && data.fieldB.length === 0) {
    const msg = 'At least one of Field A or Field B must be selected';
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: msg, path: ['fieldA'] });
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: msg, path: ['fieldB'] });
  }
});
```

### Error Handling

#### Field-Level Errors

- Errors are automatically displayed via `FormMessage` component
- Access errors via `formState.errors`
- Custom error messages come from Zod schemas

#### Form-Level Errors

- Use `form.setError('root', { message })` for form-level errors
- Handle async errors in `onSubmit` handler
- Display form-level errors appropriately

### Best Practices

#### Schema Organization

- Define schemas in separate files: `schemas/user-schema.ts`
- Export types using `z.infer<typeof schema>`
- Reuse and compose schemas across forms

#### Form Performance

- Use `mode: 'onChange'` for real-time validation
- Use `mode: 'onBlur'` for better performance
- Use `mode: 'onSubmit'` (default) for minimal validation

#### Accessibility

- Always associate labels with inputs using `FormLabel`
- Use `FormMessage` from shadcn/ui for error display
- Provide clear, actionable error messages
- Ensure keyboard navigation works properly

#### Type Safety

- Always type form data with `z.infer<typeof schema>`
- Use TypeScript strict mode
- Leverage Zod's type inference

### Testing

- Test form validation with various inputs
- Test error states and messages
- Test form submission and reset
- Test dynamic form fields
- Mock server actions/mutations in tests
