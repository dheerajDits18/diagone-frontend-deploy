import { api, listAll, type Paged } from "@/lib/api";
import type { InvitationResult } from "@/types/auth";
import type {
  Company,
  CompanyStatus,
  InvitationState,
  PlatformFeatures,
  PlatformOverview,
} from "@/types/domain";
import type {
  PermissionDefinition,
  RoleDefinition,
  RoleScope,
} from "@/types/rbac";

/**
 * Super admin calls (`/admin/*` on the API, which answers 404 to anyone else) and role calls.
 * An invitation link in a reply is shown once and then dropped: never keep it in state, storage or the URL.
 */

export interface CompanyQuery {
  q?: string;
  status?: CompanyStatus;
  invitation?: InvitationState;
  limit?: number;
  offset?: number;
}

export interface NewCompany extends Partial<CompanyContact> {
  name: string;
  owner: { firstName: string; lastName: string; email: string };
}

/** The report letterhead's contact details. An empty string clears one. */
export type CompanyContact = Pick<
  Company,
  "phone" | "fax" | "email" | "website"
>;

export interface CompanyCreated {
  company: Company;
  invitation: InvitationResult;
}

export type RoleWithCount = RoleDefinition & { userCount: number };

export interface RoleFields {
  key?: string;
  label?: string;
  shortLabel?: string;
  description?: string;
  home?: string;
  scope?: RoleScope;
  permissions?: string[];
}

/** Whose roles: the caller's own (the built-in ones for a Super Admin), or one company's, for a Super Admin. */
const rolesPath = (companyId?: string) =>
  companyId
    ? `admin/companies/${encodeURIComponent(companyId)}/roles`
    : "roles";

export const adminApi = {
  overview: () => api.get<PlatformOverview>("admin/overview"),
  features: () => api.get<PlatformFeatures>("admin/features"),
  /** Applies to every company at once. Switches left out do not change. */
  updateFeatures: (body: Partial<PlatformFeatures>) =>
    api.patch<PlatformFeatures>("admin/features", body),
  companies: (query: CompanyQuery = {}): Promise<Paged<Company>> =>
    api.list<Company>("admin/companies", { ...query }),
  company: (id: string) =>
    api.get<Company>(`admin/companies/${encodeURIComponent(id)}`),
  createCompany: (body: NewCompany) =>
    api.post<CompanyCreated>("admin/companies", body),
  updateCompany: (
    id: string,
    body: {
      name?: string;
      status?: CompanyStatus;
      version: number;
    } & Partial<CompanyContact>,
  ) => api.patch<Company>(`admin/companies/${encodeURIComponent(id)}`, body),
  /** Sets the report letterhead logo: PNG or JPEG, up to 1 MB, checked by content on the API. */
  uploadLogo: (id: string, file: File) =>
    api.upload<Company>(
      `admin/companies/${encodeURIComponent(id)}/logo`,
      file,
      {},
      "PUT",
    ),
  removeLogo: (id: string) =>
    api.delete<Company>(`admin/companies/${encodeURIComponent(id)}/logo`),
  /** Where the browser loads the logo from (this app's proxy). `version` busts the image cache. */
  logoSrc: (id: string, version: number) =>
    `/api/data/admin/companies/${encodeURIComponent(id)}/logo?v=${version}`,
  inviteOwner: (id: string) =>
    api.post<InvitationResult>(
      `admin/companies/${encodeURIComponent(id)}/owner/invitation`,
    ),

  roles: (companyId?: string) => listAll<RoleWithCount>(rolesPath(companyId)),
  role: (key: string, companyId?: string) =>
    api.get<RoleDefinition>(
      `${rolesPath(companyId)}/${encodeURIComponent(key)}`,
    ),
  createRole: (
    body: RoleFields & {
      key: string;
      label: string;
      scope: RoleScope;
      permissions: string[];
    },
    companyId?: string,
  ) => api.post<RoleDefinition>(rolesPath(companyId), body),
  updateRole: (key: string, body: RoleFields, companyId?: string) =>
    api.patch<RoleDefinition>(
      `${rolesPath(companyId)}/${encodeURIComponent(key)}`,
      body,
    ),
  setRolePermissions: (
    key: string,
    permissions: string[],
    companyId?: string,
  ) =>
    api.put<RoleDefinition>(
      `${rolesPath(companyId)}/${encodeURIComponent(key)}/permissions`,
      { permissions },
    ),
  /** A copy of a role as a new custom role of that set: how a company changes a shared built-in role. */
  cloneRole: (
    key: string,
    body: { key: string; label?: string },
    companyId?: string,
  ) =>
    api.post<RoleDefinition>(
      `${rolesPath(companyId)}/${encodeURIComponent(key)}/clone`,
      body,
    ),
  deleteRole: (key: string, companyId?: string) =>
    api.delete(`${rolesPath(companyId)}/${encodeURIComponent(key)}`),
  permissions: () => api.get<PermissionDefinition[]>("permissions"),
};
