"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SectionTitleBand } from "@/components/home/SectionTitleBand";
import { ProductCard } from "@/components/product/ProductCard";
import { getProductDepartment, type SuperCategoryMap } from "@/lib/search-filters";
import type { Product } from "@/types";

type CategoryLite = { slug: string; name: string; parentSlug?: string | null };

function pickSpec(product: Product) {
  return (
    product.specs?.find((spec) => spec.label && spec.value)?.value ||
    product.brand ||
    product.category?.name ||
    "Available"
  );
}

function SideList({
  title,
  items,
  empty,
}: {
  title: string;
  items: Product[];
  empty: string;
}) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-[#ECEAE5] bg-white shadow-[0_8px_24px_rgba(17,17,17,0.04)]">
      <div className="px-4 py-4">
        <h3 className="text-[20px]! font-semibold! tracking-[-0.01em]! text-[#111111]">
          {title}
        </h3>
      </div>
      <div>
        {items.length ? (
          items.slice(0, 4).map((product, index) => {
            const spec = pickSpec(product);
            return (
              <Link
                key={product.id}
                href={`/product/${product.slug}`}
                className={`flex items-center gap-3 px-4 py-4 transition-colors hover:bg-[#FAF8F4] ${
                  index !== Math.min(items.length, 4) - 1 ? "border-b border-[#EFEEEA]" : ""
                }`}
              >
                <div className="relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-[14px] bg-[#F7F6F3]">
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="68px"
                    className="object-contain p-2"
                  />
                </div>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[13px] font-medium leading-5 text-[#111111]">
                    {product.cardTitle ?? product.name}
                  </p>
                  <p className="mt-1 text-[12px] leading-5 text-[#6F6F69]">{spec}</p>
                  <p className="mt-1 text-[12px] font-medium text-[#8A7650]">Qty {product.stock}</p>
                </div>
              </Link>
            );
          })
        ) : (
          <p className="px-4 py-6 text-[13px] leading-6 text-[#6B6B66]">{empty}</p>
        )}
      </div>
    </div>
  );
}

function RequestList() {
  const rows = [
    { name: "Solar panel", qty: "10 pcs", spec: "Mono 450W" },
    { name: "Hybrid inverter", qty: "2 pcs", spec: "5kVA" },
    { name: "Lithium battery", qty: "4 pcs", spec: "48V" },
    { name: "MC4 connectors", qty: "50 pcs", spec: "Waterproof" },
  ];
  return (
    <div className="overflow-hidden rounded-[20px] border border-[#ECEAE5] bg-white shadow-[0_8px_24px_rgba(17,17,17,0.04)]">
      <div className="px-4 py-4">
        <h3 className="text-[20px]! font-semibold! tracking-[-0.01em]! text-[#111111]">
          Recent Purchase Requests
        </h3>
      </div>
      <div>
        {rows.map((row, index) => (
          <div
            key={row.name}
            className={`flex items-center gap-3 px-4 py-4 ${
              index !== rows.length - 1 ? "border-b border-[#EFEEEA]" : ""
            }`}
          >
            <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-[14px] bg-[#F7F6F3] text-[15px] font-bold text-[#8A7650]">
              {row.qty.split(" ")[0]}
            </div>
            <div className="min-w-0">
              <p className="line-clamp-2 text-[13px] font-medium leading-5 text-[#111111]">{row.name}</p>
              <p className="mt-1 text-[12px] leading-5 text-[#6F6F69]">{row.spec}</p>
              <p className="mt-1 text-[12px] font-medium text-[#8A7650]">{row.qty}</p>
            </div>
          </div>
        ))}
      </div>
      <Link
        href="/contact"
        className="flex items-center justify-between gap-2 border-t border-[#EFEEEA] px-4 py-3.5 text-[12px] font-semibold text-[#111111] transition-colors hover:text-[#8A7650]"
      >
        Request a product
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function InventorySections() {
  const [products, setProducts] = useState<Product[]>([]);
  const [solarProducts, setSolarProducts] = useState<Product[]>([]);
  const [electronicsProducts, setElectronicsProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryLite[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [pRes, solarRes, elecRes, cRes] = await Promise.all([
          fetch("/api/home/in-stock?limit=100&page=1"),
          fetch("/api/home/in-stock?department=solar&limit=100&page=1"),
          fetch("/api/home/in-stock?department=electronics&limit=100&page=1"),
          fetch("/api/home/in-stock/categories"),
        ]);
        const [pData, solarData, elecData, cData] = await Promise.all([
          pRes.json(),
          solarRes.json(),
          elecRes.json(),
          cRes.json(),
        ]);
        if (cancelled) return;
        if (pData.ok) setProducts(pData.products ?? []);
        if (solarData.ok) {
          const items = solarData.products ?? [];
          for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [items[i], items[j]] = [items[j], items[i]];
          }
          setSolarProducts(items);
        }
        if (elecData.ok) setElectronicsProducts(elecData.products ?? []);
        if (cData.ok) setCategories(cData.categories ?? []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const superCategoryBySlug = useMemo<SuperCategoryMap>(
    () => new Map(categories.map((category) => [category.slug, category.parentSlug ?? null])),
    [categories],
  );

  const latest = products.slice(0, 8);
  const electronics = (electronicsProducts.length
    ? electronicsProducts
    : products.filter((product) => getProductDepartment(product, superCategoryBySlug) === "electronics")
  ).slice(0, 4);
  const solar = (solarProducts.length
    ? solarProducts
    : products.filter((product) => getProductDepartment(product, superCategoryBySlug) === "solar")
  ).slice(0, 12);
  const trends = (products.length ? products : [...electronicsProducts, ...solarProducts])
    .filter((product) => product.badge || (product.stock > 0 && product.stock <= 20))
    .slice(0, 4);

  return (
    <section className="bg-white py-10 sm:py-14">
      <SectionTitleBand>Latest Inventory Posts</SectionTitleBand>
      <div className="container-page mt-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(260px,20%)_minmax(0,1fr)] lg:gap-8">
          <aside className="space-y-5 lg:self-start">
            <SideList
              title="Recent electronics"
              items={electronics.length ? electronics : latest.slice(0, 4)}
              empty="No electronics available yet."
            />
            <SideList
              title="Current Trends"
              items={trends.length ? trends : latest.slice(0, 4)}
              empty="No trending products yet."
            />
            <RequestList />
          </aside>

          <div className="min-w-0">
            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <p className="max-w-[560px] text-[14px] leading-7 text-[#5F5F5A]">
                New arrivals and available stock, ready to order.
              </p>
              <Link
                href="/search"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111111] transition-colors hover:text-[#8A7650]"
              >
                View all
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index} className="aspect-[4/5.2] animate-pulse rounded-[5px] bg-[#F5F4F1]" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
                {(latest.length ? latest : products.slice(0, 8)).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}

            <div className="mt-12">
              <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A7650]">
                    Solar only
                  </p>
                  <h2 className="mt-2 text-[28px]! font-bold! tracking-[-0.02em]! text-[#111111] sm:text-[32px]!">
                    Solar Inputs
                  </h2>
                </div>
                <Link
                  href="/category/solar-system"
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111111] transition-colors hover:text-[#8A7650]"
                >
                  See solar
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
                {solar.map((product) => (
                  <ProductCard key={`solar-${product.id}`} product={product} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
