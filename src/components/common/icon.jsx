/**
 * @fileoverview Reusable local SVG icon component.
 * Uses inline SVGs tailored for ParisarLekhan interface elements.
 * Avoids heavy third-party icon packages.
 */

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
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'aria-hidden': isDecorative ? 'true' : undefined,
    'aria-label': ariaLabel,
    role: isDecorative ? undefined : 'img',
  };

  switch (name) {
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
    case 'organize':
      return (
        <svg {...sharedProps}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case 'rotate':
      return (
        <svg {...sharedProps}>
          <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.85.83 6.72 2.24L21 7" />
          <path d="M21 3v4h-4" />
        </svg>
      );
    case 'compress':
      return (
        <svg {...sharedProps}>
          <polyline points="4 14 10 14 10 20" />
          <polyline points="20 10 14 10 14 4" />
          <line x1="14" y1="10" x2="21" y2="3" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </svg>
      );
    case 'image-to-pdf':
      return (
        <svg {...sharedProps}>
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
      );
    case 'pdf-to-image':
      return (
        <svg {...sharedProps}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <circle cx="10" cy="13" r="2" />
          <path d="m20 17-1.296-1.296a2.41 2.41 0 0 0-3.408 0L9 21" />
        </svg>
      );
    case 'resize':
      return (
        <svg {...sharedProps}>
          <polyline points="15 3 21 3 21 9" />
          <polyline points="9 21 3 21 3 15" />
          <line x1="21" y1="3" x2="14" y2="10" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </svg>
      );
    case 'overlay':
      return (
        <svg {...sharedProps}>
          <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.375 2.625a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4Z" />
        </svg>
      );
    case 'page-numbers':
      return (
        <svg {...sharedProps}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <path d="M9 13h2v5" />
          <path d="M9 18h4" />
        </svg>
      );
    case 'watermark':
      return (
        <svg {...sharedProps}>
          <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...sharedProps}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case 'search':
      return (
        <svg {...sharedProps}>
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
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
    case 'eye':
      return (
        <svg {...sharedProps}>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="3" r="3" />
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
