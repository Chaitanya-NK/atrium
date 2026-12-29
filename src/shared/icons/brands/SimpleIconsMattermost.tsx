// simple-icons:mattermost · Simple Icons by Simple Icons Collaborators · CC0-1.0 https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md
// Added with `npx @kineticui/cli icons add`. This file is yours to edit.
import * as React from 'react';

type IconProps = Omit<React.SVGProps<SVGSVGElement>, 'ref'> & {
  /** Height in px. Default 24. */
  size?: number | string;
  /** Accessible label. Without one the icon is hidden from screen readers. */
  title?: string;
};

export const SimpleIconsMattermost = React.forwardRef<SVGSVGElement, IconProps>(
  function SimpleIconsMattermost({ size = 24, title, ...props }, ref) {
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
          d="M12.081 0C7.048-.034 2.339 3.125.637 8.153c-2.125 6.276 1.24 13.086 7.516 15.21s13.086-1.24 15.21-7.516c1.727-5.1-.172-10.552-4.311-13.557l.126 2.547c2.065 2.282 2.88 5.512 1.852 8.549c-1.534 4.532-6.594 6.915-11.3 5.321c-4.708-1.593-7.28-6.559-5.745-11.092c1.031-3.046 3.655-5.121 6.694-5.67l1.642-1.94A5 5 0 0 0 12.08 0zm3.528 1.094a.3.3 0 0 0-.123.024l-.004.001a.3.3 0 0 0-.109.071c-.145.142-.657.828-.657.828L13.6 3.4l-1.3 1.585l-2.232 2.776s-1.024 1.278-.798 2.851c.226 1.574 1.396 2.34 2.304 2.648c.907.307 2.302.408 3.438-.704c1.135-1.112 1.098-2.75 1.098-2.75l-.087-3.56l-.07-2.05l-.047-1.775s.01-.856-.02-1.057a.3.3 0 0 0-.035-.107l-.006-.012l-.007-.011a.28.28 0 0 0-.229-.14"
        />
      </svg>
    );
  },
);
