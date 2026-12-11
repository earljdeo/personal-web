import type { ImageAsset } from '@/lib/content-types'

type Props = {
  logo: ImageAsset
  className: string
  /** Empty when the name is written beside the logo, so screen readers don't hear it twice. */
  alt?: string
}

/**
 * A company or client logo. Logos are small pre-sized PNGs or SVGs; a plain img keeps their
 * natural width. An SVG inside an img can never run scripts: never inline a logo's markup.
 */
export function LogoImage({ logo, className, alt = logo.alt }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logo.url}
      alt={alt}
      width={logo.width ?? undefined}
      height={logo.height ?? undefined}
      className={className}
      loading="lazy"
      decoding="async"
    />
  )
}
