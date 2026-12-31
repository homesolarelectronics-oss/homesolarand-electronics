import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AdminAuthError extends Error {
    status = 403;
    constructor(message: string) {
      super(message);
      this.name = "AdminAuthError";
    }
  }
  return {
    AdminAuthError,
    assertSameOrigin: vi.fn(),
    requirePermission: vi.fn(),
    connectToDatabase: vi.fn(),
    productFindById: vi.fn(),
    productUpdateOne: vi.fn(),
    productDeleteOne: vi.fn(),
    recordAudit: vi.fn(),
    revalidateStorefront: vi.fn(),
  };
});

vi.mock("@/lib/admin/auth", () => ({
  AdminAuthError: mocks.AdminAuthError,
  assertSameOrigin: mocks.assertSameOrigin,
  requirePermission: mocks.requirePermission,
}));

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: mocks.connectToDatabase,
}));

vi.mock("@/models/Product", () => ({
  Product: {
    findById: mocks.productFindById,
    updateOne: mocks.productUpdateOne,
    deleteOne: mocks.productDeleteOne,
  },
}));

vi.mock("@/lib/admin/audit", () => ({
  recordAudit: mocks.recordAudit,
}));

vi.mock("@/lib/admin/revalidate", () => ({
  revalidateStorefront: mocks.revalidateStorefront,
}));

import {
  deletePriceEntryProductAction,
  updatePriceEntryAction,
} from "@/app/(admin)/admin/(dashboard)/price-entry/actions";

const PRODUCT_ID = "507f1f77bcf86cd799439011";
const SESSION = {
  id: "user-1",
  name: "Price Entry",
  email: "price@solarhome.com",
  role: "price_entry",
  permissions: ["price_entry:read", "price_entry:write"],
  forcePasswordChange: false,
  sessionVersion: 1,
};

function product(overrides: Record<string, unknown> = {}) {
  return {
    _id: PRODUCT_ID,
    name: "Solar Panel 200W",
    slug: "solar-panel-200w",
    price: null,
    stock: 0,
    lowStockThreshold: 5,
    ...overrides,
  };
}

function findByIdQuery(value: unknown) {
  return {
    select: () => ({ lean: () => Promise.resolve(value) }),
    lean: () => Promise.resolve(value),
  };
}

describe("price entry actions", () => {
  beforeEach(() => {
    mocks.assertSameOrigin.mockReset().mockResolvedValue(undefined);
    mocks.requirePermission.mockReset().mockResolvedValue(SESSION);
    mocks.connectToDatabase.mockReset().mockResolvedValue(undefined);
    mocks.productFindById.mockReset();
    mocks.productUpdateOne.mockReset().mockResolvedValue({ matchedCount: 1 });
    mocks.productDeleteOne.mockReset().mockResolvedValue({ deletedCount: 1 });
    mocks.recordAudit.mockReset().mockResolvedValue(undefined);
    mocks.revalidateStorefront.mockReset();
  });

  it("requires the price entry write permission and same-origin request", async () => {
    mocks.requirePermission.mockRejectedValueOnce(
      new mocks.AdminAuthError("Your role does not allow this action."),
    );

    const result = await updatePriceEntryAction({ id: PRODUCT_ID, price: 100 });

    expect(mocks.assertSameOrigin).toHaveBeenCalled();
    expect(mocks.requirePermission).toHaveBeenCalledWith("price_entry:write");
    expect(result).toEqual({ ok: false, error: "Your role does not allow this action." });
    expect(mocks.productUpdateOne).not.toHaveBeenCalled();
  });

  it("updates only the price and clears it when null", async () => {
    mocks.productFindById.mockReturnValueOnce(findByIdQuery(product()));

    const result = await updatePriceEntryAction({ id: PRODUCT_ID, price: 1250.5 });

    expect(result).toEqual({
      ok: true,
      data: { id: PRODUCT_ID, price: 1250.5, stock: 0 },
    });
    expect(mocks.productUpdateOne).toHaveBeenCalledWith(
      { _id: PRODUCT_ID },
      { $set: { price: 1250.5 } },
    );
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: SESSION,
        action: "update",
        entity: "product",
        entityId: PRODUCT_ID,
        before: { price: null, stock: 0 },
        after: { price: 1250.5, stock: 0 },
      }),
    );
    expect(mocks.revalidateStorefront).toHaveBeenCalledWith([
      "products",
      "product-solar-panel-200w",
      "homepage",
      "categories",
    ]);

    mocks.productFindById.mockReturnValueOnce(findByIdQuery(product({ price: 1250.5 })));
    const cleared = await updatePriceEntryAction({ id: PRODUCT_ID, price: null });
    expect(cleared).toEqual({ ok: true, data: { id: PRODUCT_ID, price: null, stock: 0 } });
    expect(mocks.productUpdateOne).toHaveBeenLastCalledWith(
      { _id: PRODUCT_ID },
      { $set: { price: null } },
    );
  });

  it("updates stock atomically and recalculates status from the threshold", async () => {
    mocks.productFindById.mockReturnValueOnce(findByIdQuery(product()));
    await updatePriceEntryAction({ id: PRODUCT_ID, stock: 0 });
    expect(mocks.productUpdateOne).toHaveBeenLastCalledWith(
      { _id: PRODUCT_ID },
      { $set: { stock: 0, status: "out_of_stock" } },
    );

    mocks.productFindById.mockReturnValueOnce(findByIdQuery(product({ lowStockThreshold: 5 })));
    await updatePriceEntryAction({ id: PRODUCT_ID, stock: 5 });
    expect(mocks.productUpdateOne).toHaveBeenLastCalledWith(
      { _id: PRODUCT_ID },
      { $set: { stock: 5, status: "low_stock" } },
    );

    mocks.productFindById.mockReturnValueOnce(findByIdQuery(product({ lowStockThreshold: null })));
    await updatePriceEntryAction({ id: PRODUCT_ID, stock: 6 });
    expect(mocks.productUpdateOne).toHaveBeenLastCalledWith(
      { _id: PRODUCT_ID },
      { $set: { stock: 6, status: "in_stock" } },
    );
  });

  it("rejects invalid or empty updates before touching the database", async () => {
    const invalid = await updatePriceEntryAction({ id: PRODUCT_ID, price: -1 });
    expect(invalid.ok).toBe(false);
    const fractional = await updatePriceEntryAction({ id: PRODUCT_ID, stock: 1.5 });
    expect(fractional.ok).toBe(false);
    const empty = await updatePriceEntryAction({ id: PRODUCT_ID });
    expect(empty.ok).toBe(false);
    expect(mocks.productUpdateOne).not.toHaveBeenCalled();
  });

  it("reports a missing product", async () => {
    mocks.productFindById.mockReturnValueOnce(findByIdQuery(null));
    const updated = await updatePriceEntryAction({ id: PRODUCT_ID, price: 10 });
    expect(updated).toEqual({ ok: false, error: "Product not found." });

    mocks.productFindById.mockReturnValueOnce(findByIdQuery(null));
    const deleted = await deletePriceEntryProductAction({ id: PRODUCT_ID });
    expect(deleted).toEqual({ ok: false, error: "Product not found." });
  });

  it("deletes the product, audits the removal and revalidates the storefront", async () => {
    mocks.productFindById.mockReturnValueOnce(findByIdQuery(product({ price: 80, stock: 4 })));

    const result = await deletePriceEntryProductAction({ id: PRODUCT_ID });

    expect(result).toEqual({ ok: true, data: null });
    expect(mocks.requirePermission).toHaveBeenCalledWith("price_entry:write");
    expect(mocks.productDeleteOne).toHaveBeenCalledWith({ _id: PRODUCT_ID });
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: SESSION,
        action: "delete",
        entity: "product",
        entityId: PRODUCT_ID,
        before: {
          name: "Solar Panel 200W",
          slug: "solar-panel-200w",
          price: 80,
          stock: 4,
        },
      }),
    );
    expect(mocks.revalidateStorefront).toHaveBeenCalledWith([
      "products",
      "product-solar-panel-200w",
      "homepage",
      "categories",
    ]);
  });
});
