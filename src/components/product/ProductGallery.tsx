"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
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
            ? "grid gap-3 sm:grid-cols-[66px_minmax(0,1fr)] sm:gap-3.5 lg:grid-cols-[72px_minmax(0,1fr)]"
            : ""
        }
      >
        {multiple ? (
          <div className="order-2 flex gap-2 overflow-x-auto pb-1 sm:order-1 sm:flex-col sm:gap-2.5 sm:overflow-visible sm:pb-0">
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
                  className={`relative aspect-square w-[58px] shrink-0 overflow-hidden rounded-[4px] border p-[3px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:w-full ${
                    selected
                      ? "border-ink bg-white ring-1 ring-ink"
                      : "border-line bg-white hover:border-ink/35"
                  }`}
                >
                  <span className="relative block h-full w-full overflow-hidden bg-white">
                    <Image
                      src={image.thumbSrc ?? image.src}
                      alt={image.alt}
                      fill
                      sizes="72px"
                      className="object-contain p-0.5"
                    />
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div
          className={`relative aspect-[4/3] overflow-hidden rounded-[5px] border border-line bg-white ${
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
                ? "(min-width: 1440px) 500px, (min-width: 1024px) 46vw, 100vw"
                : "(min-width: 1440px) 600px, (min-width: 1024px) 52vw, 100vw"
            }
            className={multiple ? "object-contain p-2 sm:p-3" : "object-contain p-2 sm:p-4"}
          />

          {multiple ? (
            <span className="pointer-events-none absolute left-3 top-3 rounded-[3px] border border-line bg-white/95 px-2 py-1 font-mono text-[9px] font-medium tracking-[0.1em] text-muted">
              {String(activeIndex + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Zoom ${productName} image`}
            className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-[4px] border border-line bg-white/95 text-ink shadow-[0_2px_8px_rgba(11,31,58,0.08)] transition-colors duration-150 hover:border-ink hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <ZoomIn className="h-4 w-4" strokeWidth={1.8} />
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
            className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-150 hover:border-ink sm:right-7 sm:top-7"
          >
            <X className="h-4.5 w-4.5" strokeWidth={1.7} />
          </button>

          {multiple ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                selectImage(activeIndex - 1);
              }}
              aria-label="Previous image"
              className="absolute left-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-150 hover:border-ink sm:left-7"
            >
              <ChevronLeft className="h-4.5 w-4.5" strokeWidth={1.7} />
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
              className="absolute right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-150 hover:border-ink sm:right-7"
            >
              <ChevronRight className="h-4.5 w-4.5" strokeWidth={1.7} />
            </button>
          ) : null}

          {multiple ? (
            <p className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px]! leading-4! text-muted">
              {activeIndex + 1} / {images.length}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
