"use client";

import imageDimensions from "@/data/image-dimensions.json";

const dimensionsBySource: Readonly<Record<string, readonly number[]>> =
  imageDimensions;

export type ImageInEntryProps = {
  src: string | string[];
  alt: string | string[];
  onImageClick?: (_imgSrc: string) => void;
  caption: string;
  className?: string;
  imageClassName?: string;
  captionClassName?: string;
  height?: number;
  aspectRatio?: string;
};

export function ImageInEntry({
  src,
  alt,
  caption,
  className = "",
  imageClassName = "",
  captionClassName = "",
  height,
  aspectRatio,
  onImageClick,
}: ImageInEntryProps) {
  const srcArr = Array.isArray(src) ? src : [src];
  const altArr = Array.isArray(alt) ? alt : [alt];
  const images = srcArr.map((imgSrc) => {
    const dimensions = dimensionsBySource[imgSrc];
    const [width, originalHeight] = Array.isArray(dimensions) ? dimensions : [];
    const [ratioWidth, ratioHeight] =
      width && originalHeight ? [width, originalHeight] : [8, 5];
    return { imgSrc, width, originalHeight, ratioWidth, ratioHeight };
  });
  const minRatio = Math.min(
    1,
    ...images.map(({ ratioWidth, ratioHeight }) => ratioWidth / ratioHeight),
  );

  return (
    <figure className={`flex flex-col space-y-2 ${className}`}>
      <div className="flex w-full items-stretch justify-center gap-4">
        {images.map(
          ({ imgSrc, width, originalHeight, ratioWidth, ratioHeight }, idx) => {
            const ratio = aspectRatio ?? `${ratioWidth} / ${ratioHeight}`;
            return (
              <div
                key={imgSrc + idx}
                className={`relative min-w-0 overflow-hidden rounded-lg bg-gray-100 ${
                  height ? "max-w-full" : "flex-1"
                }`}
                style={{
                  aspectRatio: ratio,
                  // 비율에 맞춰 너비를 나누면 각 이미지의 높이가 같아집니다.
                  flexGrow:
                    !height && !aspectRatio
                      ? ratioWidth / ratioHeight / minRatio
                      : undefined,
                  width: height ? `calc(${height}px * (${ratio}))` : undefined,
                }}
              >
                <img
                  src={imgSrc}
                  alt={altArr[idx] || ""}
                  width={width}
                  height={originalHeight}
                  loading="lazy"
                  decoding="async"
                  className={`absolute inset-0 w-full h-full object-cover transition-transform duration-300 hover:scale-105 ${imageClassName} cursor-pointer`}
                  onClick={() => {
                    onImageClick?.(imgSrc);
                  }}
                />
              </div>
            );
          },
        )}
      </div>
      {caption.length > 0 && (
        <figcaption
          className={`text-sm text-gray-500 text-center px-2 leading-relaxed ${captionClassName}`}
        >
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
