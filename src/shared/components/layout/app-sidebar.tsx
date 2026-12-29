'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Badge, Sidebar, SidebarItem, SidebarSection } from '@kineticui/ui';
import {
  BriefcaseIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CalendarIcon,
  HomeIcon,
  ShieldIcon,
  SparkleIcon,
  UsersIcon,
  type IconComponent,
  CheckCircleIcon,
  UserIcon,
  TreeIcon,
  ClockIcon,
  BarChartIcon,
  TableIcon,
  LayersIcon,
  UserCheckIcon,
  KanbanIcon,
  FolderIcon,
  GaugeIcon,
  TimerIcon,
  FileTextIcon,
  LaptopIcon,
  MonitorIcon,
  MessageSquareIcon,
  InboxIcon,
  UserPlusIcon,
  BookOpenIcon,
} from '@kineticui/icons';
import { NAV_ITEMS, NAV_SECTIONS, type NavKey } from '@/shared/constants/navigation';
import type { RoleKey } from '@/shared/enums/role-key.enum';
import { AtriumMark } from './atrium-mark';

const NAV_ICONS: Record<NavKey, IconComponent> = {
  home: HomeIcon,
  people: UsersIcon,
  orgChart: TreeIcon,
  teams: LayersIcon,
  projects: KanbanIcon,
  myProjects: FolderIcon,
  timesheet: TimerIcon,
  timesheetReport: FileTextIcon,
  myAssets: LaptopIcon,
  myDocuments: FileTextIcon,
  assets: MonitorIcon,
  onboarding: UserPlusIcon,
  help: MessageSquareIcon,
  helpQueue: InboxIcon,
  helpReport: FileTextIcon,
  allocation: GaugeIcon,
  moments: SparkleIcon,
  policies: BookOpenIcon,
  attendance: ClockIcon,
  leaves: CalendarIcon,
  holidays: CalendarDaysIcon,
  roles: ShieldIcon,
  myTeam: UserCheckIcon,
  teamAttendance: BarChartIcon,
  attendanceReport: TableIcon,
  approvals: CheckCircleIcon,
  employees: BriefcaseIcon,
  teamCalendar: CalendarCheckIcon,
  profile: UserIcon,
};

interface AppSidebarProps {
  roles: readonly RoleKey[];
  footer: ReactNode;
  /** Counts worked out on the server, shown beside an item (0 or missing shows nothing). */
  badges?: Partial<Record<NavKey, number>>;
}

export function AppSidebar({ roles, footer, badges = {} }: AppSidebarProps) {
  const t = useTranslations();
  const pathname = usePathname();

  const visible = NAV_ITEMS.filter(
    (item) => item.roles.length === 0 || item.roles.some((role) => roles.includes(role)),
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
          <span className="font-display text-base font-semibold">{t('app.name')}</span>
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
