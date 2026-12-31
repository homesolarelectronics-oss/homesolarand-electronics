import { describe, expect, it } from "vitest";
import { ASSIGNABLE_ADMIN_ROLES, ROLE_LABELS, can, isAdminRole } from "@/lib/admin/permissions";
import { ADMIN_NAV, PRICE_ENTRY_NAV, STOCK_MANAGER_NAV, canSeeSide } from "@/lib/admin/nav";
import { adminLandingPath } from "@/lib/admin/redirect";

describe("split admin roles", () => {
  it("keeps legacy roles readable for sign-in", () => {
    for (const role of ["owner", "admin", "editor", "support"]) {
      expect(isAdminRole(role)).toBe(true);
    }
    expect(isAdminRole("developer")).toBe(true);
    expect(isAdminRole("shop_admin")).toBe(true);
    expect(isAdminRole("photographer")).toBe(true);
    expect(isAdminRole("price_entry")).toBe(true);
    expect(isAdminRole("stock_manager")).toBe(true);
  });

  it("the price entry account reaches the grid and edit pages linked from it", () => {
    expect(can("price_entry", "price_entry:read")).toBe(true);
    expect(can("price_entry", "price_entry:write")).toBe(true);
    expect(can("price_entry", "products:edit")).toBe(true);
    expect(adminLandingPath("price_entry")).toBe("/admin/price-entry");

    const denied = [
      "dashboard:read",
      "products:read",
      "products:write",
      "categories:read",
      "inventory:read",
      "inventory:write",
      "orders:read",
      "customers:read",
      "reviews:read",
      "campaigns:read",
      "coupons:read",
      "media:read",
      "media:write",
      "reports:read",
      "settings:read",
      "settings:write",
      "users:read",
      "users:write",
      "audit:read",
      "smtp:read",
    ];
    for (const permission of denied) {
      expect(can("price_entry", permission as never)).toBe(false);
    }

    const entryItems = PRICE_ENTRY_NAV.flatMap((group) => group.items);
    expect(entryItems.map((item) => item.href)).toEqual(["/admin/price-entry"]);
    expect(canSeeSide("price_entry", "shop")).toBe(true);
    expect(canSeeSide("price_entry", "developer")).toBe(false);

    // The panel is only granted to its own role plus the two full-access roles.
    for (const role of [
      "shop_admin",
      "admin",
      "editor",
      "support",
      "photographer",
      "stock_manager",
    ] as const) {
      expect(can(role, "price_entry:read")).toBe(false);
      expect(can(role, "price_entry:write")).toBe(false);
    }
    expect(can("owner", "price_entry:write")).toBe(true);
    expect(can("developer", "price_entry:write")).toBe(true);
  });

  it("the stock manager account only reaches the stock register", () => {
    expect(can("stock_manager", "stock:read")).toBe(true);
    expect(can("stock_manager", "stock:write")).toBe(true);
    expect(adminLandingPath("stock_manager")).toBe("/admin/stock");

    const denied = [
      "dashboard:read",
      "products:read",
      "products:write",
      "products:edit",
      "price_entry:read",
      "price_entry:write",
      "categories:read",
      "categories:write",
      "inventory:read",
      "inventory:write",
      "orders:read",
      "orders:write",
      "customers:read",
      "customers:write",
      "reviews:read",
      "campaigns:read",
      "coupons:read",
      "media:read",
      "media:write",
      "reports:read",
      "settings:read",
      "settings:write",
      "users:read",
      "users:write",
      "audit:read",
      "smtp:read",
    ];
    for (const permission of denied) {
      expect(can("stock_manager", permission as never)).toBe(false);
    }

    const stockItems = STOCK_MANAGER_NAV.flatMap((group) => group.items);
    expect(stockItems.map((item) => item.href)).toEqual(["/admin/stock"]);
    expect(stockItems.every((item) => item.permission === "stock:read")).toBe(true);
    expect(canSeeSide("stock_manager", "shop")).toBe(true);
    expect(canSeeSide("stock_manager", "developer")).toBe(false);

    // Only the stock role plus the full-access, legacy-admin and shop roles can open the register.
    for (const role of ["owner", "developer", "shop_admin", "admin"] as const) {
      expect(can(role, "stock:read")).toBe(true);
      expect(can(role, "stock:write")).toBe(true);
    }
    for (const role of ["price_entry", "photographer", "editor", "support"] as const) {
      expect(can(role, "stock:read")).toBe(false);
      expect(can(role, "stock:write")).toBe(false);
    }
  });

  it("the photographer account only reaches the inventory portal", () => {
    expect(can("photographer", "inventory:read")).toBe(true);
    expect(can("photographer", "inventory:write")).toBe(true);
    expect(can("photographer", "dashboard:read")).toBe(true);

    const denied = [
      "products:read",
      "products:write",
      "categories:read",
      "orders:read",
      "customers:read",
      "reviews:read",
      "campaigns:read",
      "coupons:read",
      "media:read",
      "reports:read",
      "homepage:read",
      "settings:read",
      "settings:write",
      "contact:read",
      "shipping:read",
      "seo:read",
      "users:read",
      "users:write",
      "audit:read",
      "smtp:read",
    ];
    for (const permission of denied) {
      expect(can("photographer", permission as never)).toBe(false);
    }
  });

  it("offers the assignable roles with labels", () => {
    expect(ASSIGNABLE_ADMIN_ROLES).toEqual([
      "owner",
      "developer",
      "shop_admin",
      "price_entry",
      "stock_manager",
    ]);
    expect(ROLE_LABELS.developer).toBe("Developer");
    expect(ROLE_LABELS.shop_admin).toBe("Shop Admin");
    expect(ROLE_LABELS.price_entry).toBe("Price & Quantity Entry");
    expect(ROLE_LABELS.stock_manager).toBe("Stock Manager");
    expect(adminLandingPath("shop_admin")).toBe("/admin");
  });

  it("developer owns layout, SEO, performance, email, users and audit", () => {
    const owned = [
      "homepage:write",
      "navigation:write",
      "footer:write",
      "pages:write",
      "media:write",
      "settings:write",
      "notifications:write",
      "smtp:write",
      "seo:write",
      "users:write",
      "audit:read",
    ];
    for (const permission of owned) {
      expect(can("developer", permission as never)).toBe(true);
    }
  });

  it("developer is the super admin with full access", () => {
    const full = [
      "products:read",
      "products:write",
      "orders:read",
      "orders:write",
      "inventory:write",
      "shipping:write",
      "contact:write",
      "campaigns:write",
      "users:write",
      "settings:write",
    ];
    for (const permission of full) {
      expect(can("developer", permission as never)).toBe(true);
    }
  });

  it("shop admin runs products, stock, orders, customers and shop settings", () => {
    const owned = [
      "products:write",
      "categories:write",
      "inventory:write",
      "orders:write",
      "customers:write",
      "reviews:write",
      "campaigns:write",
      "coupons:write",
      "shipping:write",
      "contact:write",
      "media:write",
      "reports:read",
    ];
    for (const permission of owned) {
      expect(can("shop_admin", permission as never)).toBe(true);
    }
  });

  it("shop admin never reaches layout, SEO, performance or system settings", () => {
    const denied = [
      "homepage:read",
      "homepage:write",
      "navigation:write",
      "footer:write",
      "pages:write",
      "settings:read",
      "settings:write",
      "notifications:write",
      "smtp:read",
      "seo:read",
      "seo:write",
      "users:read",
      "users:write",
      "audit:read",
    ];
    for (const permission of denied) {
      expect(can("shop_admin", permission as never)).toBe(false);
    }
  });

  it("shows each role only its half of the sidebar", () => {
    expect(canSeeSide("owner", "shop")).toBe(true);
    expect(canSeeSide("owner", "developer")).toBe(true);
    // The developer is the super admin: both halves.
    expect(canSeeSide("developer", "shop")).toBe(true);
    expect(canSeeSide("developer", "developer")).toBe(true);
    expect(canSeeSide("shop_admin", "shop")).toBe(true);
    expect(canSeeSide("shop_admin", "developer")).toBe(false);
    expect(canSeeSide("photographer", "shop")).toBe(true);
    expect(canSeeSide("photographer", "developer")).toBe(false);
  });

  it("keeps the shop half to the day-to-day links, including the stock register", () => {
    const shopItems = ADMIN_NAV.filter((group) => group.side === "shop").flatMap((group) => group.items);
    expect(shopItems).toHaveLength(13);
    const hrefs = shopItems.map((item) => item.href);
    expect(hrefs).toEqual([
      "/admin",
      "/admin/reports",
      "/admin/orders",
      "/admin/customers",
      "/admin/products",
      "/admin/stock",
      "/admin/categories",
      "/admin/inventory",
      "/admin/suppliers",
      "/admin/purchase-orders",
      "/admin/reviews",
      "/admin/discounts/campaigns",
      "/admin/discounts/coupons",
    ]);
    // Nothing settings-, SEO- or design-shaped belongs on the shop half.
    expect(hrefs.some((href) => href.startsWith("/admin/settings"))).toBe(false);
    expect(hrefs.some((href) => href.startsWith("/admin/storefront"))).toBe(false);
    expect(hrefs).not.toContain("/admin/users");
    expect(hrefs).not.toContain("/admin/audit");
  });

  it("keeps every role able to read the dashboard", () => {
    for (const role of ["owner", "developer", "shop_admin"] as const) {
      expect(can(role, "dashboard:read")).toBe(true);
    }
  });
});