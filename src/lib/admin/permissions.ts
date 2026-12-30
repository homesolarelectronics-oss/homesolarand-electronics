/**
 * Roles are split by responsibility, not by seniority:
 *
 * - owner: everything, including account management.
 * - developer: the super admin — full access to both halves of the sidebar
 *   and every permission, the same power as the owner.
 * - shop_admin (shopkeeper): running the shop — the day-to-day sidebar links
 *   for products, stock, orders, customers, promotions, reviews and reports.
 *   Settings, SEO, storefront design, users and the audit log are the
 *   developer's half and stay out of the shopkeeper's sidebar.
 * - photographer: the inventory portal only — browsing inventory and capturing
 *   product photos. Nothing else in the admin panel is reachable.
 * - price_entry: the price and quantity grid, plus editing an existing product
 *   opened from that grid. Inline price/quantity entry and product removal live
 *   on the grid; the edit page is only reachable through a product name. No
 *   dashboard, product list, new-product form or any other admin page.
 * - stock_manager: the Excel-style stock register only. Add, edit, archive,
 *   restore and delete stock rows, including stock-only items that are hidden
 *   from the storefront. No dashboard, orders, customers or settings access.
 *
 * The legacy roles (admin, editor, support) stay readable so accounts created
 * before the split keep signing in with the permissions they had.
 */
export const ADMIN_ROLES = [
  "owner",
  "developer",
  "shop_admin",
  "admin",
  "editor",
  "support",
  "photographer",
  "price_entry",
  "stock_manager",
] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

/** Roles that can be assigned when inviting or editing an account. */
export const ASSIGNABLE_ADMIN_ROLES = [
  "owner",
  "developer",
  "shop_admin",
  "price_entry",
  "stock_manager",
] as const;
export type AssignableAdminRole = (typeof ASSIGNABLE_ADMIN_ROLES)[number];

export const ROLE_LABELS: Record<AdminRole, string> = {
  owner: "Owner",
  developer: "Developer",
  shop_admin: "Shop Admin",
  photographer: "Inventory Photographer",
  price_entry: "Price & Quantity Entry",
  stock_manager: "Stock Manager",
  admin: "Administrator",
  editor: "Editor",
  support: "Support",
};

export const ROLE_DESCRIPTIONS: Record<AssignableAdminRole, string> = {
  owner: "Full access, including user accounts and roles.",
  developer: "Super admin — full access to the shop and developer halves of the sidebar.",
  shop_admin: "Products, inventory, orders, customers, discounts, reviews and reports.",
  price_entry: "Price and quantity grid plus editing an existing product opened from the grid — no dashboard, product list or other admin sections.",
  stock_manager: "Spreadsheet-style stock register: add, edit, archive, restore and delete stock items (including stock-only items) — no dashboard, orders, customers or settings.",
};

export const PERMISSIONS = [
  "dashboard:read",
  "orders:read",
  "orders:write",
  "customers:read",
  "customers:write",
  "products:read",
  "products:write",
  "products:edit",
  "price_entry:read",
  "price_entry:write",
  "categories:read",
  "categories:write",
  "inventory:read",
  "inventory:write",
  "stock:read",
  "stock:write",
  "reviews:read",
  "reviews:write",
  "campaigns:read",
  "campaigns:write",
  "coupons:read",
  "coupons:write",
  "homepage:read",
  "homepage:write",
  "navigation:read",
  "navigation:write",
  "footer:read",
  "footer:write",
  "pages:read",
  "pages:write",
  "media:read",
  "media:write",
  "newsletter:read",
  "newsletter:write",
  "emails:read",
  "emails:write",
  "messages:read",
  "messages:write",
  "reports:read",
  "settings:read",
  "settings:write",
  "contact:read",
  "contact:write",
  "notifications:read",
  "notifications:write",
  "shipping:read",
  "shipping:write",
  "smtp:read",
  "smtp:write",
  "seo:read",
  "seo:write",
  "users:read",
  "users:write",
  "audit:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL: Permission[] = [...PERMISSIONS];

/** Everything the shopkeeper needs to run the shop day to day. */
const SHOP_ADMIN_ALLOWED: Permission[] = [
  "dashboard:read",
  "orders:read",
  "orders:write",
  "customers:read",
  "customers:write",
  "products:read",
  "products:write",
  "categories:read",
  "categories:write",
  "inventory:read",
  "inventory:write",
  "stock:read",
  "stock:write",
  "reviews:read",
  "reviews:write",
  "campaigns:read",
  "campaigns:write",
  "coupons:read",
  "coupons:write",
  "messages:read",
  "messages:write",
  "reports:read",
  // Customer-facing shop settings.
  "contact:read",
  "contact:write",
  "shipping:read",
  "shipping:write",
  // Uploading product photos.
  "media:read",
  "media:write",
  "newsletter:read",
  "newsletter:write",
];

/**
 * The photographer only ever touches inventory: they open the inventory
 * portal, see the products and their photos, and capture new product images
 * straight to Cloudinary. No products, orders, customers or settings access.
 */
const PHOTOGRAPHER_ALLOWED: Permission[] = [
  // Dashboard, for the one-click shortcut into the inventory portal.
  "dashboard:read",
  "inventory:read",
  "inventory:write",
];

/**
 * The price-entry account works from the price and quantity grid. It can edit
 * an existing product opened from a product name on that grid (including the
 * product editor's image and related-product pickers), but has no dashboard,
 * product list, new-product form, inventory portal or settings access.
 */
const PRICE_ENTRY_ALLOWED: Permission[] = [
  "price_entry:read",
  "price_entry:write",
  "products:edit",
];

/** The stock manager works only in the spreadsheet-style stock register. */
const STOCK_MANAGER_ALLOWED: Permission[] = ["stock:read", "stock:write"];

const ADMIN_DENIED: Permission[] = [
  "users:read",
  "users:write",
  "smtp:read",
  "smtp:write",
  // The price & quantity grid is a dedicated restricted portal, not part of
  // the legacy administrator role.
  "price_entry:read",
  "price_entry:write",
];

const EDITOR_ALLOWED: Permission[] = [
  "dashboard:read",
  "products:read",
  "products:write",
  "categories:read",
  "categories:write",
  "inventory:read",
  "inventory:write",
  "reviews:read",
  "reviews:write",
  "campaigns:read",
  "campaigns:write",
  "coupons:read",
  "coupons:write",
  "homepage:read",
  "homepage:write",
  "navigation:read",
  "navigation:write",
  "footer:read",
  "footer:write",
  "pages:read",
  "pages:write",
  "media:read",
  "media:write",
  "reports:read",
  "settings:read",
  "contact:read",
  "notifications:read",
  "shipping:read",
  "seo:read",
  "seo:write",
];

const SUPPORT_ALLOWED: Permission[] = [
  "dashboard:read",
  "orders:read",
  "orders:write",
  "customers:read",
  "customers:write",
  "messages:read",
  "messages:write",
  "reviews:read",
  "reviews:write",
  "products:read",
  "categories:read",
  "inventory:read",
  "campaigns:read",
  "coupons:read",
  "homepage:read",
  "navigation:read",
  "footer:read",
  "pages:read",
  "media:read",
  "newsletter:read",
  "emails:read",
  "reports:read",
  "settings:read",
  "contact:read",
  "notifications:read",
  "shipping:read",
  "seo:read",
];

const MATRIX: Record<AdminRole, Permission[]> = {
  owner: ALL,
  // Super admin: same reach as the owner, including the shopkeeper's half.
  developer: ALL,
  shop_admin: SHOP_ADMIN_ALLOWED,
  admin: ALL.filter((permission) => !ADMIN_DENIED.includes(permission)),
  editor: EDITOR_ALLOWED,
  support: SUPPORT_ALLOWED,
  photographer: PHOTOGRAPHER_ALLOWED,
  price_entry: PRICE_ENTRY_ALLOWED,
  stock_manager: STOCK_MANAGER_ALLOWED,
};

export function permissionsFor(role: AdminRole): Permission[] {
  return MATRIX[role];
}

export function can(role: AdminRole, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function isAdminRole(value: string): value is AdminRole {
  return (ADMIN_ROLES as readonly string[]).includes(value);
}

export function isAssignableAdminRole(value: string): value is AssignableAdminRole {
  return (ASSIGNABLE_ADMIN_ROLES as readonly string[]).includes(value);
}