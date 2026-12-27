import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertSameOrigin: vi.fn(),
  requireAnyPermission: vi.fn(),
  requirePermission: vi.fn(),
  connectToDatabase: vi.fn(),
  categoryFindById: vi.fn(),
  productFindOne: vi.fn(),
  productFindById: vi.fn(),
  productCreate: vi.fn(),
  recordAudit: vi.fn(),
  revalidateStorefront: vi.fn(),
}));

vi.mock("@/lib/admin/auth", () => ({
  AdminAuthError: class AdminAuthError extends Error {
    readonly status: number;
    constructor(message: string, status = 403) {
      super(message);
      this.name = "AdminAuthError";
      this.status = status;
    }
  },
  assertSameOrigin: mocks.assertSameOrigin,
  requirePermission: mocks.requirePermission,
  requireAnyPermission: mocks.requireAnyPermission,
}));

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: mocks.connectToDatabase,
}));

vi.mock("@/models/Category", () => ({
  Category: { findById: mocks.categoryFindById },
}));

vi.mock("@/models/Product", () => ({
  Product: {
    findOne: mocks.productFindOne,
    findById: mocks.productFindById,
    create: mocks.productCreate,
  },
}));

vi.mock("@/lib/admin/audit", () => ({
  recordAudit: mocks.recordAudit,
}));

vi.mock("@/lib/admin/revalidate", () => ({
  revalidateStorefront: mocks.revalidateStorefront,
}));

vi.mock("@/lib/seo/slug", () => ({
  appendSlugHistory: (history: unknown[]) => history,
}));

import { saveProductAction } from "@/app/(admin)/admin/(dashboard)/products/actions";

const PRODUCT_ID = "507f1f77bcf86cd799439011";
const CATEGORY_ID = "507f1f77bcf86cd799439012";

const SESSION = {
  id: "user-1",
  name: "Price Entry",
  email: "price@solarhome.com",
  role: "price_entry",
  permissions: ["price_entry:read", "price_entry:write", "products:edit"],
  forcePasswordChange: false,
  sessionVersion: 1,
};

const productPayload = {
  name: "Solar Panel 200W",
  slug: "solar-panel-200w",
  publishStatus: "active",
  category: CATEGORY_ID,
  stock: 3,
  shortDescription: "A compact panel.",
  description: "A compact solar panel for small installations.",
  images: [{ src: "/images/products/panel.jpg" }],
};

function leanQuery(value: unknown) {
  return { select: () => ({ lean: () => Promise.resolve(value) }) };
}

describe("product edit permissions", () => {
  beforeEach(() => {
    mocks.assertSameOrigin.mockReset().mockResolvedValue(undefined);
    mocks.requireAnyPermission.mockReset().mockResolvedValue(SESSION);
    mocks.requirePermission.mockReset();
    mocks.connectToDatabase.mockReset().mockResolvedValue(undefined);
    mocks.categoryFindById.mockReset().mockReturnValue(leanQuery({ _id: CATEGORY_ID }));
    mocks.productFindOne.mockReset().mockReturnValue(leanQuery(null));
    mocks.productFindById.mockReset();
    mocks.productCreate.mockReset();
    mocks.recordAudit.mockReset().mockResolvedValue(undefined);
    mocks.revalidateStorefront.mockReset();
  });

  it("allows the price entry role to update an existing product", async () => {
    const product = {
      _id: PRODUCT_ID,
      slug: productPayload.slug,
      slugHistory: [] as unknown[],
      name: productPayload.name,
      price: null as number | null,
      stock: 3,
      publishStatus: productPayload.publishStatus,
      set(patch: Record<string, unknown>) {
        Object.assign(this, patch);
      },
      async save() {
        return this;
      },
    };
    mocks.productFindById.mockResolvedValue(product);

    const result = await saveProductAction({ ...productPayload, id: PRODUCT_ID });

    expect(result).toEqual({ ok: true, data: { id: PRODUCT_ID } });
    expect(mocks.requireAnyPermission).toHaveBeenCalledWith(["products:write", "products:edit"]);
    expect(mocks.productFindById).toHaveBeenCalledWith(PRODUCT_ID);
    expect(mocks.productCreate).not.toHaveBeenCalled();
  });

  it("does not let the price entry role create products", async () => {
    const result = await saveProductAction(productPayload);

    expect(result).toEqual({ ok: false, error: "Your role does not allow creating products." });
    expect(mocks.connectToDatabase).not.toHaveBeenCalled();
    expect(mocks.productCreate).not.toHaveBeenCalled();
  });
});
