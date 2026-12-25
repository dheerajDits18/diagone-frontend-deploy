import { api } from "@/lib/api";
import type { CompanyContact } from "@/lib/admin-api";
import type { CompanyProfile } from "@/types/domain";

/**
 * The signed-in user's own company (`/company` on the API, SA13): its logo and the contact details its
 * reports are headed with. Only a role holding `company:profile` (the owner) may call these. The name
 * and status are a Super Admin's (SA6).
 */
export const companyApi = {
  profile: () => api.get<CompanyProfile>("company"),
  update: (body: Partial<CompanyContact> & { version: number }) =>
    api.patch<CompanyProfile>("company", body),
  /** PNG or JPEG, up to 1 MB, checked by content on the API. */
  uploadLogo: (file: File) =>
    api.upload<CompanyProfile>("company/logo", file, {}, "PUT"),
  removeLogo: () => api.delete<CompanyProfile>("company/logo"),
  /** Where the browser loads the logo from (this app's proxy). `version` busts the image cache. */
  logoSrc: (version: number) => `/api/data/company/logo?v=${version}`,
};
