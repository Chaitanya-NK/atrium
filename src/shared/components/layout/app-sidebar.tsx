'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Badge, Sidebar, SidebarItem, SidebarSection } from '@kineticui/ui';
import {
  BarChartIcon,
  BellIcon,
  BookCheckIcon,
  CalendarIcon,
  CalendarStarIcon,
  CalendarWeekIcon,
  ChartPieSliceIcon,
  CheckCircleIcon,
  ClockIcon,
  FileChartIcon,
  FileSpreadsheetIcon,
  DoorOpenIcon,
  FileStackIcon,
  FolderIcon,
  GaugeIcon,
  HeadsetIcon,
  HomeIcon,
  IdCardIcon,
  InboxIcon,
  KanbanIcon,
  LaptopIcon,
  LayersIcon,
  MonitorIcon,
  SettingsIcon,
  SitemapIcon,
  SparkleIcon,
  TableClockIcon,
  TimerIcon,
  UserCheckIcon,
  UserIcon,
  UserPlusIcon,
  UserShieldIcon,
  UsersIcon,
  type IconComponent,
} from '@kineticui/icons';
import { NAV_ITEMS, NAV_SECTIONS, type NavFlag, type NavKey } from '@/shared/constants/navigation';
import type { RoleKey } from '@/shared/enums/role-key.enum';
import { AtriumMark } from './atrium-mark';

const NAV_ICONS: Record<NavKey, IconComponent> = {
  home: HomeIcon,
  people: UsersIcon,
  orgChart: SitemapIcon,
  teams: LayersIcon,
  projects: KanbanIcon,
  myProjects: FolderIcon,
  timesheet: TimerIcon,
  timesheetReport: FileSpreadsheetIcon,
  myAssets: LaptopIcon,
  myDocuments: FileStackIcon,
  leaving: DoorOpenIcon,
  assets: MonitorIcon,
  onboarding: UserPlusIcon,
  help: HeadsetIcon,
  helpQueue: InboxIcon,
  helpReport: FileChartIcon,
  exitInsights: ChartPieSliceIcon,
  allocation: GaugeIcon,
  moments: SparkleIcon,
  policies: BookCheckIcon,
  attendance: ClockIcon,
  leaves: CalendarIcon,
  holidays: CalendarStarIcon,
  roles: UserShieldIcon,
  myTeam: UserCheckIcon,
  teamAttendance: BarChartIcon,
  attendanceReport: TableClockIcon,
  approvals: CheckCircleIcon,
  employees: IdCardIcon,
  teamCalendar: CalendarWeekIcon,
  profile: UserIcon,
  notifications: BellIcon,
  settings: SettingsIcon,
};

interface AppSidebarProps {
  roles: readonly RoleKey[];
  footer: ReactNode;
  /** Counts worked out on the server, shown beside an item (0 or missing shows nothing). */
  badges?: Partial<Record<NavKey, number>>;
  /** Which conditional items apply to this user. */
  flags?: Partial<Record<NavFlag, boolean>>;
  /** Beside the name at the top (the notification bell). */
  headerAction?: ReactNode;
}

export function AppSidebar({
  roles,
  footer,
  badges = {},
  flags = {},
  headerAction,
}: AppSidebarProps) {
  const t = useTranslations();
  const pathname = usePathname();

  const visible = NAV_ITEMS.filter(
    (item) =>
      (item.roles.length === 0 || item.roles.some((role) => roles.includes(role))) &&
      (!item.when || flags[item.when] === true),
  );

  const activeKey = visible
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.key;

  return (
    <Sidebar
      className="sticky top-0 h-dvh"
      header={
        <div className="flex items-center gap-2.5 px-2 py-1">
          <AtriumMark size={32} />
          <span className="font-display flex-1 text-base font-semibold">{t('app.name')}</span>
          {headerAction}
        </div>
      }
      footer={footer}
    >
      {NAV_SECTIONS.map((section) => {
        const items = visible.filter((item) => item.section === section);
        if (items.length === 0) return null;
        return (
          <SidebarSection key={section} title={t(`nav.sections.${section}`)}>
            {items.map((item) => {
              const Icon = NAV_ICONS[item.key];
              const count = badges[item.key] ?? 0;
              return (
                <SidebarItem
                  key={item.key}
                  href={item.href}
                  label={t(`nav.${item.key}`)}
                  icon={<Icon />}
                  active={item.key === activeKey}
                  badge={
                    count > 0 ? (
                      <Badge variant="solid" size="sm" aria-label={t('nav.badge', { count })}>
                        {count}
                      </Badge>
                    ) : undefined
                  }
                />
              );
            })}
          </SidebarSection>
        );
      })}
    </Sidebar>
  );
}
