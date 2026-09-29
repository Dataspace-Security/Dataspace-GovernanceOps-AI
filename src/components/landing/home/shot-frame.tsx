import Image from "next/image";
import { Lock } from "lucide-react";

/**
 * A real product screenshot in a browser frame.
 *
 * Deliberately NOT the `.ph` treatment: that one is for photography and
 * applies a fixed aspect-ratio with `object-fit: cover` plus a violet multiply
 * overlay, which crops the UI out of a screenshot and tints it. Here the image
 * keeps its natural ratio and true colour, so the dashboard stays readable.
 */
export function ShotFrame({
  src,
  alt,
  url,
  sizes,
  priority = false,
}: {
  src: string;
  alt: string;
  url: string;
  sizes: string;
  priority?: boolean;
}) {
  return (
    <div className="appshot shot">
      <div className="appshot__bar">
        <span className="dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="appshot__url">
          <Lock size={10} strokeWidth={2.4} aria-hidden="true" />
          {url}
        </span>
      </div>
      <Image
        className="shot__img"
        src={src}
        alt={alt}
        width={2880}
        height={1800}
        sizes={sizes}
        priority={priority}
      />
    </div>
  );
}
