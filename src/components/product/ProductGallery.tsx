"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronGlyph,
  CrossGlyph,
  OpticalGlyph,
} from "@/components/product/ProductGlyphs";
import type { ProductImage } from "@/types";

export function ProductGallery({
  images,
  productName,
}: {
  images: ProductImage[];
  productName: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectImage = useCallback(
    (index: number, scrollThumb = false) => {
      if (!images.length) return;
      const nextIndex = ((index % images.length) + images.length) % images.length;
      setActiveIndex(nextIndex);
      if (scrollThumb) {
        thumbRefs.current[nextIndex]?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "nearest",
        });
      }
    },
    [images.length],
  );

  useEffect(() => {
    if (!lightboxOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxOpen(false);
      if (images.length > 1 && event.key === "ArrowLeft") selectImage(activeIndex - 1);
      if (images.length > 1 && event.key === "ArrowRight") selectImage(activeIndex + 1);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, images.length, lightboxOpen, selectImage]);

  if (!images.length) return null;

  const activeImage = images[activeIndex] ?? images[0];
  const multiple = images.length > 1;

  return (
    <>
      <div
        className={
          multiple
            ? "grid gap-4 sm:grid-cols-[74px_minmax(0,1fr)] sm:gap-4 lg:grid-cols-[80px_minmax(0,1fr)]"
            : ""
        }
      >
        {multiple ? (
          <div className="order-2 flex gap-2.5 overflow-x-auto pb-1 sm:order-1 sm:flex-col sm:gap-3 sm:overflow-visible sm:pb-0">
            {images.map((image, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={`${image.src}-${index}`}
                  ref={(node) => {
                    thumbRefs.current[index] = node;
                  }}
                  type="button"
                  onClick={() => selectImage(index)}
                  aria-label={`Show image ${index + 1} of ${images.length}`}
                  aria-current={selected}
                  className={`relative aspect-square w-[64px] shrink-0 overflow-hidden rounded-[5px] border p-[4px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:w-full ${
                    selected
                      ? "border-navy bg-white ring-1 ring-navy"
                      : "border-line bg-white hover:border-ink/35"
                  }`}
                >
                  <span className="relative block h-full w-full overflow-hidden bg-white">
                    <Image
                      src={image.thumbSrc ?? image.src}
                      alt={image.alt}
                      fill
                      sizes="80px"
                      className="object-contain p-0.5"
                    />
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div
          className={`relative aspect-[4/3] overflow-hidden rounded-[6px] border border-line bg-white ${
            multiple ? "order-1 sm:order-2" : ""
          }`}
        >
          <Image
            src={activeImage.src}
            alt={activeImage.alt}
            fill
            priority
            sizes={
              multiple
                ? "(min-width: 1440px) 520px, (min-width: 1024px) 48vw, 100vw"
                : "(min-width: 1440px) 620px, (min-width: 1024px) 54vw, 100vw"
            }
            className={multiple ? "object-contain p-3 sm:p-4" : "object-contain p-3 sm:p-5"}
          />

          {multiple ? (
            <span className="pointer-events-none absolute left-4 top-4 rounded-[4px] border border-line bg-white/95 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-[0.1em] text-muted">
              {String(activeIndex + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Zoom ${productName} image`}
            className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-[6px] border border-line bg-white/95 text-ink shadow-[0_4px_14px_rgba(11,31,58,0.1)] transition-colors duration-150 hover:border-ink hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <OpticalGlyph className="h-5 w-5" strokeWidth={1.7} />
          </button>
        </div>
      </div>

      {lightboxOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${productName} image viewer`}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-white/95 p-4 sm:p-8"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close image viewer"
            className="absolute right-5 top-5 z-10 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-white text-ink shadow-[0_8px_24px_rgba(11,31,58,0.12)] transition-colors duration-150 hover:border-ink sm:right-8 sm:top-8"
          >
            <CrossGlyph className="h-5 w-5" strokeWidth={1.9} />
          </button>

          {multiple ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                selectImage(activeIndex - 1);
              }}
              aria-label="Previous image"
              className="absolute left-4 z-10 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-white text-ink shadow-[0_8px_24px_rgba(11,31,58,0.12)] transition-colors duration-150 hover:border-ink sm:left-8"
            >
              <ChevronGlyph direction="left" className="h-5 w-5" strokeWidth={2} />
            </button>
          ) : null}

          <div
            className="relative h-[72vh] w-[90vw] max-w-[1100px]"
            onClick={(event) => event.stopPropagation()}
          >
            <Image
              src={activeImage.src}
              alt={activeImage.alt}
              fill
              sizes="90vw"
              className="object-contain"
            />
          </div>

          {multiple ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                selectImage(activeIndex + 1);
              }}
              aria-label="Next image"
              className="absolute right-4 z-10 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-white text-ink shadow-[0_8px_24px_rgba(11,31,58,0.12)] transition-colors duration-150 hover:border-ink sm:right-8"
            >
              <ChevronGlyph direction="right" className="h-5 w-5" strokeWidth={2} />
            </button>
          ) : null}

          {multiple ? (
            <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[13px]! leading-5! font-medium text-ink">
              {activeIndex + 1} / {images.length}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
