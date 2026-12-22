import { Banner } from "@/components/shared/Section";

/**
 * Step 4. Files cannot be stored yet: the API keeps uploads on its own disk, which the host clears at each
 * restart (O7, B2, B4). So this step uploads nothing and says so, rather than keeping only a file name.
 */
export function StepDocuments() {
  return (
    <div className="space-y-3">
      <Banner tone="info" title="Document upload is not available yet">
        Demographics, insurance card, hearing test and office notes cannot be attached to an order for now. You can still submit the order; documents will be added once file storage is connected.
      </Banner>
    </div>
  );
}
