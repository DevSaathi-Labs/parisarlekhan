/**
 * @fileoverview Reusable local SVG icon component for ParisarLekhan.
 * Uses uniform-stroke (Lucide-compatible) 24x24 vector SVGs with crisp
 * optical centering, zero external icon library overhead, and format monograms.
 */

export const SUPPORTED_ICON_NAMES = Object.freeze([
  'files',
  'merge',
  'split',
  'layers',
  'organize',
  'rotate-cw',
  'rotate',
  'file-archive',
  'compress',
  'scaling',
  'resize',
  'crop',
  'file-pen-line',
  'overlay',
  'type',
  'image-plus',
  'list-ordered',
  'page-numbers',
  'stamp',
  'watermark',
  'shield-check',
  'shield',
  'file-output',
  'file-minus',
  'image',
  'image-to-pdf',
  'file-image',
  'pdf-to-image',
  'file-text',
  'presentation',
  'file-spreadsheet',
  'table',
  'file-word-to-pdf',
  'file-word-from-pdf',
  'file-powerpoint-to-pdf',
  'file-powerpoint-from-pdf',
  'file-excel-to-pdf',
  'file-excel-from-pdf',
  'code',
  'scan-text',
  'search',
  'sliders-horizontal',
  'lock',
  'arrow-right',
  'check',
  'alert-circle',
  'convert',
  'menu',
  'close',
  'x',
  'info',
  'file',
  'video',
  'upload',
  'eye',
  'graduation-cap',
  'briefcase-business',
  'sun',
  'moon',
  'moon-star',
  'monitor',
  'arrow-up-right',
  'chevron-down',
  'chevron-left',
  'chevron-right',
  'chevrons-right',
  'chevrons-down',
  'circle-check',
]);

/**
 * Renders a crisp Office document sheet with subtle format monogram ('W' | 'P' | 'X')
 * and directional arrow indicator ('to-pdf' | 'from-pdf') without overcrowding.
 */
function renderOfficeFormatIcon(formatLetter, direction, sharedProps) {
  const arrow =
    direction === 'to-pdf' ? (
      // Upward-right direction cue ("Convert to PDF")
      <>
        <path d="M16.5 18v-5" />
        <path d="M14.5 15l2-2 2 2" />
      </>
    ) : (
      // Outward-down direction cue ("Extract from PDF")
      <>
        <path d="M16.5 13v5" />
        <path d="M14.5 16l2 2 2-2" />
      </>
    );

  let monogram = null;
  if (formatLetter === 'W') {
    monogram = <path d="M7.5 12.5l1.1 5 1.3-3.3 1.3 3.3 1.1-5" />;
  } else if (formatLetter === 'P') {
    monogram = (
      <>
        <path d="M8.5 17.5v-5h1.9a1.4 1.4 0 0 1 0 2.8H8.5" />
      </>
    );
  } else if (formatLetter === 'X') {
    monogram = (
      <>
        <path d="M8.2 12.5l3.6 5" />
        <path d="M11.8 12.5l-3.6 5" />
      </>
    );
  }

  return (
    <svg {...sharedProps}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      {monogram}
      {arrow}
    </svg>
  );
}

/**
 * @param {Object} props
 * @param {string} props.name - Icon identifier matching registry or UI components.
 * @param {number} [props.size=20] - Dimensions in pixels.
 * @param {string} [props.className] - Optional CSS class.
 * @param {string} [props.ariaLabel] - Accessible label if not purely decorative.
 */
export function Icon({ name, size = 20, className = '', ariaLabel }) {
  const isDecorative = !ariaLabel;

  const sharedProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'aria-hidden': isDecorative ? 'true' : undefined,
    'aria-label': ariaLabel,
    role: isDecorative ? undefined : 'img',
    focusable: 'false',
  };

  const symbolId = SUPPORTED_ICON_NAMES.includes(name) ? name : 'default';

  return (
    <svg {...sharedProps}>
      <use href={`#pl-icon-${symbolId}`} />
    </svg>
  );
}

/**
 * Single inline SVG sprite mounted once in RootLayout so icons reuse <symbol> definitions.
 */
export function SvgSprite() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
    >
      <defs>
        {[...SUPPORTED_ICON_NAMES, 'default'].map((iconName) => {
          const el = renderIconElement(iconName, {});
          return (
            <symbol key={iconName} id={`pl-icon-${iconName}`} viewBox="0 0 24 24">
              {el?.props?.children}
            </symbol>
          );
        })}
      </defs>
    </svg>
  );
}

function renderIconElement(name, sharedProps) {

  switch (name) {
    case 'files':
      return (
        <svg {...sharedProps}>
          <path d="M15.5 2H8.6c-.4 0-.8.2-1.1.5-.3.3-.5.7-.5 1.1v12.8c0 .4.2.8.5 1.1.3.3.7.5 1.1.5h9.8c.4 0 .8-.2 1.1-.5.3-.3.5-.7.5-1.1V6.5L15.5 2z" />
          <path d="M3 7.6v12.8c0 .4.2.8.5 1.1.3.3.7.5 1.1.5h9.8" />
          <path d="M15 2v5h5" />
        </svg>
      );
    case 'merge':
      return (
        <svg {...sharedProps}>
          <path d="M4 4v6h6" />
          <path d="M20 20v-6h-6" />
          <path d="M4 10l7 7" />
          <path d="M20 14l-7-7" />
        </svg>
      );
    case 'split':
      return (
        <svg {...sharedProps}>
          <path d="M16 3h5v5" />
          <path d="M8 3H3v5" />
          <path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3" />
          <path d="m15 9 6-6" />
        </svg>
      );
    case 'layers':
      return (
        <svg {...sharedProps}>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      );
    case 'organize':
      return (
        <svg {...sharedProps}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case 'rotate-cw':
    case 'rotate':
      return (
        <svg {...sharedProps}>
          <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
          <path d="M21 3v5h-5" />
        </svg>
      );
    case 'file-archive':
    case 'compress':
      return (
        <svg {...sharedProps}>
          <path d="M16 22h2a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v18" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <circle cx="10" cy="20" r="2" />
          <path d="M10 7V6" />
          <path d="M10 12v-1" />
          <path d="M10 18v-2" />
        </svg>
      );
    case 'scaling':
    case 'resize':
      return (
        <svg {...sharedProps}>
          <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M14 15H9v-5" />
          <path d="M16 3h5v5" />
          <path d="M21 3 9 15" />
        </svg>
      );
    case 'crop':
      return (
        <svg {...sharedProps}>
          <path d="M6 2v14a2 2 0 0 0 2 2h14" />
          <path d="M18 22V8a2 2 0 0 0-2-2H2" />
        </svg>
      );
    case 'file-pen-line':
    case 'overlay':
      return (
        <svg {...sharedProps}>
          <path d="m18 5-2.414-2.414A2 2 0 0 0 14.172 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2" />
          <path d="M21.378 12.626a1 1 0 0 0-3.004-3.004l-4.01 4.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z" />
          <path d="M8 18h1" />
        </svg>
      );
    case 'type':
      return (
        <svg {...sharedProps}>
          <polyline points="4 7 4 4 20 4 20 7" />
          <line x1="9" y1="20" x2="15" y2="20" />
          <line x1="12" y1="4" x2="12" y2="20" />
        </svg>
      );
    case 'image-plus':
      return (
        <svg {...sharedProps}>
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7" />
          <line x1="16" y1="5" x2="22" y2="5" />
          <line x1="19" y1="2" x2="19" y2="8" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
        </svg>
      );
    case 'list-ordered':
    case 'page-numbers':
      return (
        <svg {...sharedProps}>
          <line x1="10" y1="6" x2="21" y2="6" />
          <line x1="10" y1="12" x2="21" y2="12" />
          <line x1="10" y1="18" x2="21" y2="18" />
          <path d="M4 6h1v4" />
          <path d="M4 10h2" />
          <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
        </svg>
      );
    case 'stamp':
    case 'watermark':
      return (
        <svg {...sharedProps}>
          <path d="M5 22h14" />
          <path d="M19.27 13.73A2.5 2.5 0 0 0 17.5 13h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1.5c0-.66-.26-1.3-.73-1.77Z" />
          <path d="M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-3-3c-1.66 0-3 1-3 3s1 2 1 3.5V13" />
        </svg>
      );
    case 'shield-check':
      return (
        <svg {...sharedProps}>
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...sharedProps}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case 'file-output':
      return (
        <svg {...sharedProps}>
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M4 7V4a2 2 0 0 1 2-2 2 2 0 0 0-2 2" />
          <path d="M4 18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v3" />
          <path d="m5 11-3 3" />
          <path d="m5 17-3-3h10" />
        </svg>
      );
    case 'file-minus':
      return (
        <svg {...sharedProps}>
          <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M9 15h6" />
        </svg>
      );
    case 'image':
    case 'image-to-pdf':
      return (
        <svg {...sharedProps}>
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
        </svg>
      );
    case 'file-image':
    case 'pdf-to-image':
      return (
        <svg {...sharedProps}>
          <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <circle cx="10" cy="12" r="2" />
          <path d="m20 17-1.296-1.296a2.41 2.41 0 0 0-3.408 0L9 22" />
        </svg>
      );
    case 'file-text':
      return (
        <svg {...sharedProps}>
          <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M10 9H8" />
          <path d="M16 13H8" />
          <path d="M16 17H8" />
        </svg>
      );
    case 'presentation':
      return (
        <svg {...sharedProps}>
          <path d="M2 3h20" />
          <path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3" />
          <path d="m7 21 5-5 5 5" />
        </svg>
      );
    case 'file-spreadsheet':
      return (
        <svg {...sharedProps}>
          <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M8 13h2" />
          <path d="M14 13h2" />
          <path d="M8 17h2" />
          <path d="M14 17h2" />
        </svg>
      );
    case 'table':
      return (
        <svg {...sharedProps}>
          <path d="M12 3v18" />
          <rect width="18" height="18" x="3" y="3" rx="2" />
          <path d="M3 9h18" />
          <path d="M3 15h18" />
        </svg>
      );
    case 'file-word-to-pdf':
      return renderOfficeFormatIcon('W', 'to-pdf', sharedProps);
    case 'file-word-from-pdf':
      return renderOfficeFormatIcon('W', 'from-pdf', sharedProps);
    case 'file-powerpoint-to-pdf':
      return renderOfficeFormatIcon('P', 'to-pdf', sharedProps);
    case 'file-powerpoint-from-pdf':
      return renderOfficeFormatIcon('P', 'from-pdf', sharedProps);
    case 'file-excel-to-pdf':
      return renderOfficeFormatIcon('X', 'to-pdf', sharedProps);
    case 'file-excel-from-pdf':
      return renderOfficeFormatIcon('X', 'from-pdf', sharedProps);
    case 'code':
      return (
        <svg {...sharedProps}>
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    case 'scan-text':
      return (
        <svg {...sharedProps}>
          <path d="M3 7V5a2 2 0 0 1 2-2h2" />
          <path d="M17 3h2a2 2 0 0 1 2 2v2" />
          <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
          <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
          <path d="M7 8h8" />
          <path d="M7 12h10" />
          <path d="M7 16h6" />
        </svg>
      );
    case 'search':
      return (
        <svg {...sharedProps}>
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      );
    case 'sliders-horizontal':
      return (
        <svg {...sharedProps}>
          <line x1="21" x2="14" y1="4" y2="4" />
          <line x1="10" x2="3" y1="4" y2="4" />
          <line x1="21" x2="12" y1="12" y2="12" />
          <line x1="8" x2="3" y1="12" y2="12" />
          <line x1="21" x2="16" y1="20" y2="20" />
          <line x1="12" x2="3" y1="20" y2="20" />
          <line x1="14" x2="14" y1="2" y2="6" />
          <line x1="8" x2="8" y1="10" y2="14" />
          <line x1="16" x2="16" y1="18" y2="22" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...sharedProps}>
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      );
    case 'arrow-right':
      return (
        <svg {...sharedProps}>
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </svg>
      );
    case 'check':
      return (
        <svg {...sharedProps}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      );
    case 'alert-circle':
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      );
    case 'convert':
      return (
        <svg {...sharedProps}>
          <path d="M7 10v12" />
          <path d="M17 14v-12" />
          <path d="M3 14l4-4 4 4" />
          <path d="M21 10l-4 4-4-4" />
        </svg>
      );
    case 'menu':
      return (
        <svg {...sharedProps}>
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      );
    case 'close':
    case 'x':
      return (
        <svg {...sharedProps}>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      );
    case 'info':
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      );
    case 'file':
      return (
        <svg {...sharedProps}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      );
    case 'video':
      return (
        <svg {...sharedProps}>
          <path d="m22 8-6 4 6 4V8z" />
          <rect x="2" y="6" width="14" height="12" rx="2" ry="2" />
        </svg>
      );
    case 'upload':
      return (
        <svg {...sharedProps}>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      );
    case 'eye':
      return (
        <svg {...sharedProps}>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case 'graduation-cap':
      return (
        <svg {...sharedProps}>
          <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
          <path d="M22 10v6" />
          <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
        </svg>
      );
    case 'briefcase-business':
      return (
        <svg {...sharedProps}>
          <path d="M12 12h.01" />
          <path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
          <path d="M22 13a18.15 18.15 0 0 1-20 0" />
          <rect width="20" height="14" x="2" y="6" rx="2" />
        </svg>
      );
    case 'sun':
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2" />
          <path d="M12 20v2" />
          <path d="m4.93 4.93 1.41 1.41" />
          <path d="m17.66 17.66 1.41 1.41" />
          <path d="M2 12h2" />
          <path d="M20 12h2" />
          <path d="m6.34 17.66-1.41 1.41" />
          <path d="m19.07 4.93-1.41 1.41" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...sharedProps}>
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      );
    case 'moon-star':
      return (
        <svg {...sharedProps}>
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9" />
          <path d="M20 3v4" />
          <path d="M22 5h-4" />
        </svg>
      );
    case 'monitor':
      return (
        <svg {...sharedProps}>
          <rect width="20" height="14" x="2" y="3" rx="2" />
          <line x1="8" x2="16" y1="21" y2="21" />
          <line x1="12" x2="12" y1="17" y2="21" />
        </svg>
      );
    case 'arrow-up-right':
      return (
        <svg {...sharedProps}>
          <path d="M7 17 17 7" />
          <path d="M7 7h10v10" />
        </svg>
      );
    case 'chevrons-right':
      return (
        <svg {...sharedProps}>
          <path d="m6 17 5-5-5-5" />
          <path d="m13 17 5-5-5-5" />
        </svg>
      );
    case 'chevrons-down':
      return (
        <svg {...sharedProps}>
          <path d="m7 6 5 5 5-5" />
          <path d="m7 13 5 5 5-5" />
        </svg>
      );
    case 'chevron-down':
      return (
        <svg {...sharedProps}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case 'chevron-left':
      return (
        <svg {...sharedProps}>
          <path d="m15 18-6-6 6-6" />
        </svg>
      );
    case 'chevron-right':
      return (
        <svg {...sharedProps}>
          <path d="m9 18 6-6-6-6" />
        </svg>
      );
    case 'circle-check':
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    default:
      return (
        <svg {...sharedProps}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      );
  }
}
