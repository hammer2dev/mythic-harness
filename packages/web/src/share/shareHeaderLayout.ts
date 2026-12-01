export interface ShareHeaderMeasurements {
  /** 分享 Header shell 的宽度。 */
  shellWidth: number;
  /** 内容 rail 左右边缘到 shell 边缘的距离。 */
  railContentLeft: number;
  railContentRight: number;
  brandWidth: number;
  titleContentWidth: number;
  themeWidth: number;
  gap?: number;
  /** 宽屏锚点距视口边缘的内边距。 */
  edgePadding?: number;
  /** 两侧元素进入连续位移动画前必须保留的安全间距。 */
  minClearance?: number;
}

export interface ShareHeaderView {
  /** 0 是内容栏内联位置，1 是视口两侧锚定位置。 */
  progress: number;
  brandLeft: number;
  titleLeft: number;
  titleWidth: number;
  themeRight: number;
  titleTruncated: boolean;
}

const DEFAULT_GAP = 16;
const DEFAULT_EDGE_PADDING = 24;
const DEFAULT_MIN_CLEARANCE = 16;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}

/** 根据内容栏和视口之间的空间计算品牌、标题和主题按钮的连续位置。 */
export function resolveShareHeaderView({
  shellWidth,
  railContentLeft,
  railContentRight,
  brandWidth,
  titleContentWidth,
  themeWidth,
  gap = DEFAULT_GAP,
  edgePadding = DEFAULT_EDGE_PADDING,
  minClearance = DEFAULT_MIN_CLEARANCE,
}: ShareHeaderMeasurements): ShareHeaderView {
  const normalizedShellWidth = Math.max(0, shellWidth);
  const normalizedRailLeft = Math.max(0, railContentLeft);
  const normalizedRailRight = Math.max(0, railContentRight);
  const normalizedBrandWidth = Math.max(0, brandWidth);
  const normalizedTitleContentWidth = Math.max(0, titleContentWidth);
  const normalizedThemeWidth = Math.max(0, themeWidth);
  const normalizedGap = Math.max(0, gap);
  const normalizedEdgePadding = Math.max(0, edgePadding);
  const normalizedMinClearance = Math.max(0, minClearance);
  const brandRequiredGutter = normalizedBrandWidth + normalizedEdgePadding + normalizedMinClearance;
  const brandProgress = clamp(normalizedRailLeft / brandRequiredGutter, 0, 1);
  const narrowBrandLeft = normalizedRailLeft;
  const narrowTitleLeft = normalizedRailLeft + normalizedBrandWidth + normalizedGap;
  const wideBrandLeft = normalizedEdgePadding;
  const wideTitleLeft = normalizedRailLeft;
  const wideTitleRight = normalizedShellWidth - normalizedRailRight;
  const brandLeft = lerp(narrowBrandLeft, wideBrandLeft, brandProgress);
  const titleLeft = Math.max(
    brandLeft + normalizedBrandWidth + normalizedGap,
    lerp(narrowTitleLeft, wideTitleLeft, brandProgress),
  );

  const themeRequiredGutter = normalizedThemeWidth + normalizedEdgePadding + normalizedMinClearance;
  const themeProgress =
    normalizedThemeWidth === 0 ? 1 : clamp(normalizedRailRight / themeRequiredGutter, 0, 1);
  const themeRight = lerp(normalizedRailRight, normalizedEdgePadding, themeProgress);
  const narrowTitleRight =
    normalizedShellWidth - normalizedRailRight - normalizedThemeWidth - normalizedGap;
  const titleRight = Math.min(
    lerp(narrowTitleRight, wideTitleRight, themeProgress),
    normalizedShellWidth - themeRight - normalizedThemeWidth - normalizedGap,
  );
  const titleWidth = Math.max(0, titleRight - titleLeft);

  return {
    progress: Math.min(brandProgress, themeProgress),
    brandLeft,
    titleLeft,
    titleWidth,
    themeRight,
    titleTruncated: normalizedTitleContentWidth > titleWidth,
  };
}
