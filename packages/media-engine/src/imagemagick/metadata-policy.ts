import {
  formatSupportsAlpha,
  type ImageMetadataPolicy,
} from "@convertonlinething/shared";

export function requiresAlphaFlattening(
  targetFormat: string,
  sourceHasAlpha: boolean,
): boolean {
  return sourceHasAlpha && !formatSupportsAlpha(targetFormat);
}

/**
 * Builds explicit ImageMagick arguments for EXIF orientation, ICC color profile,
 * metadata retention/removal, and alpha-channel preservation/flattening.
 * Never silently discards transparency when output format cannot store alpha.
 */
export function buildImageMetadataPolicyArgs(
  policy: ImageMetadataPolicy,
  targetFormat: string,
  sourceHasAlpha: boolean,
): string[] {
  const args: string[] = [];

  if (policy.orientation === "auto-orient") {
    args.push("-auto-orient");
  }

  if (policy.metadata === "strip") {
    // Deliberate privacy-oriented metadata removal; keep ICC if explicitly preserving color.
    if (policy.colorProfile === "preserve") {
      args.push("-define", "profile:keep=icc", "+profile", "!icc,*");
    } else {
      args.push("-strip");
    }
  }

  if (policy.colorProfile === "srgb") {
    args.push("-colorspace", "sRGB");
  }

  if (policy.alpha === "flatten" || requiresAlphaFlattening(targetFormat, sourceHasAlpha)) {
    args.push("-background", policy.matteColor, "-alpha", "remove", "-alpha", "off");
  }

  return args;
}
