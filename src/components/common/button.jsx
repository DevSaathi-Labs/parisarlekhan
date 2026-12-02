import styles from './button.module.css';

/**
 * @param {Object} props
 * @param {'primary' | 'secondary' | 'outline' | 'accent' | 'subtle'} [props.variant='primary']
 * @param {'sm' | 'md' | 'lg'} [props.size='md']
 * @param {boolean} [props.disabled=false]
 * @param {string} [props.href] - If supplied, renders as an anchor link.
 * @param {React.ReactNode} props.children
 * @param {string} [props.className]
 * @param {() => void} [props.onClick]
 * @param {'button' | 'submit' | 'reset'} [props.type='button']
 */
export function Button({
  variant = 'primary',
  size = 'md',
  disabled = false,
  href,
  children,
  className = '',
  onClick,
  type = 'button',
  ...rest
}) {
  const combinedClass = `${styles.button} ${styles[variant]} ${styles[size]} ${className}`.trim();

  if (href) {
    if (disabled) {
      return (
        <span
          className={`${combinedClass} ${styles.disabled}`}
          aria-disabled="true"
          role="link"
          tabIndex={-1}
        >
          {children}
        </span>
      );
    }
    return (
      <a href={href} className={combinedClass} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      className={combinedClass}
      disabled={disabled}
      onClick={onClick}
      {...rest}
    >
      {children}
    </button>
  );
}
