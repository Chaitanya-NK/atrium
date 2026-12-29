// simple-icons:x · Simple Icons by Simple Icons Collaborators · CC0-1.0 https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md
// Added with `npx @kineticui/cli icons add`. This file is yours to edit.
import * as React from 'react';

type IconProps = Omit<React.SVGProps<SVGSVGElement>, 'ref'> & {
  /** Height in px. Default 24. */
  size?: number | string;
  /** Accessible label. Without one the icon is hidden from screen readers. */
  title?: string;
};

export const SimpleIconsX = React.forwardRef<SVGSVGElement, IconProps>(function SimpleIconsX(
  { size = 24, title, ...props },
  ref,
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      {...props}
    >
      {title ? <title>{title}</title> : null}
      <path
        fill="currentColor"
        d="M14.234 10.162L22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299l-.929-1.329L3.076 1.56h3.182l5.965 8.532l.929 1.329l7.754 11.09h-3.182z"
      />
    </svg>
  );
});
