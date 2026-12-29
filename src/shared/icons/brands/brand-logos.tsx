import { createElement, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { LogosGoogleIcon } from './LogosGoogleIcon';
import { SimpleIconsGithub } from './SimpleIconsGithub';
import { SimpleIconsGooglechat } from './SimpleIconsGooglechat';
import { SimpleIconsGooglemeet } from './SimpleIconsGooglemeet';
import { SimpleIconsLinkedin } from './SimpleIconsLinkedin';
import { SimpleIconsMattermost } from './SimpleIconsMattermost';
import { SimpleIconsMicrosoftteams } from './SimpleIconsMicrosoftteams';
import { SimpleIconsSlack } from './SimpleIconsSlack';
import { SimpleIconsX } from './SimpleIconsX';
import { SimpleIconsZoom } from './SimpleIconsZoom';

/** A logo from this folder: one colour (the text's), except Google's G. */
export type BrandLogo = ComponentType<
  Omit<SVGProps<SVGSVGElement>, 'ref'> & { size?: number | string; title?: string }
>;

/** Google's G in its own colours, as their sign-in guidelines ask. */
export const GoogleLogo: BrandLogo = LogosGoogleIcon;

/** By chat app, matching the chat_app enum in SQL. */
export const CHAT_APP_LOGOS: Record<string, BrandLogo> = {
  slack: SimpleIconsSlack,
  teams: SimpleIconsMicrosoftteams,
  google_chat: SimpleIconsGooglechat,
  mattermost: SimpleIconsMattermost,
};

/** By profile link. A personal website has no logo. */
export const LINK_LOGOS: Record<string, BrandLogo> = {
  linkedin: SimpleIconsLinkedin,
  github: SimpleIconsGithub,
  x: SimpleIconsX,
};

const MEETING_HOSTS: readonly (readonly [string, BrandLogo])[] = [
  ['meet.google.com', SimpleIconsGooglemeet],
  ['zoom.us', SimpleIconsZoom],
  ['teams.microsoft.com', SimpleIconsMicrosoftteams],
  ['teams.live.com', SimpleIconsMicrosoftteams],
];

/** The logo for a meeting link's service, or null for any other link. */
export function meetingLogo(url: string): BrandLogo | null {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  const hit = MEETING_HOSTS.find(([h]) => host === h || host.endsWith(`.${h}`));
  return hit ? hit[1] : null;
}

type MarkProps = Omit<SVGProps<SVGSVGElement>, 'ref'> & {
  size?: number | string;
  /** Shown when there's no logo for it. */
  fallback?: ReactNode;
};

function Mark({
  logo,
  fallback = null,
  ...props
}: MarkProps & { logo: BrandLogo | null | undefined }) {
  return logo ? createElement(logo, props) : <>{fallback}</>;
}

/** A chat app's logo. */
export function ChatAppLogo({ app, ...props }: MarkProps & { app: string }) {
  return <Mark logo={CHAT_APP_LOGOS[app]} {...props} />;
}

/** A profile link's logo (none for a personal website). */
export function LinkLogo({ link, ...props }: MarkProps & { link: string }) {
  return <Mark logo={LINK_LOGOS[link]} {...props} />;
}

/** The logo of a meeting link's service (Meet, Zoom, Teams). */
export function MeetingLogo({ url, ...props }: MarkProps & { url: string }) {
  return <Mark logo={meetingLogo(url)} {...props} />;
}
