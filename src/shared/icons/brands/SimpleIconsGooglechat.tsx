// simple-icons:googlechat · Simple Icons by Simple Icons Collaborators · CC0-1.0 https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md
// Added with `npx @kineticui/cli icons add`. This file is yours to edit.
import * as React from 'react';

type IconProps = Omit<React.SVGProps<SVGSVGElement>, 'ref'> & {
  /** Height in px. Default 24. */
  size?: number | string;
  /** Accessible label. Without one the icon is hidden from screen readers. */
  title?: string;
};

export const SimpleIconsGooglechat = React.forwardRef<SVGSVGElement, IconProps>(
  function SimpleIconsGooglechat({ size = 24, title, ...props }, ref) {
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
          d="M1.637 0C.733 0 0 .733 0 1.637v16.5c0 .904.733 1.636 1.637 1.636h3.955v3.323c0 .804.97 1.207 1.539.638l3.963-3.96h11.27c.903 0 1.636-.733 1.636-1.637V5.592L18.408 0Zm3.955 5.592h12.816v8.59H8.455l-2.863 2.863Z"
        />
      </svg>
    );
  },
);
