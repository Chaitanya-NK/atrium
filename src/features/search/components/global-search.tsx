'use client';

import { createElement, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button, CommandPalette, Kbd, type CommandItem } from '@kineticui/ui';
import {
  BoltIcon,
  CalendarWeekIcon,
  ClockIcon,
  KeyIcon,
  MonitorIcon,
  MoonIcon,
  SearchIcon,
  SettingsIcon,
  SunIcon,
  type IconComponent,
} from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { useChangePreferences } from '@/features/settings';
import { NAV_ICONS } from '@/shared/components/layout/nav-icons';
import { NAV_ITEMS, type NavFlag, type NavItem } from '@/shared/constants/navigation';
import { ROUTES } from '@/shared/constants/routes';
import type { RoleKey } from '@/shared/enums/role-key.enum';
import type { Preferences } from '@/shared/types/preferences.types';
import {
  SEARCH_ACTIONS,
  SEARCH_SETTINGS,
  type RecentKind,
  type SearchAction,
  type SearchSettingKey,
} from '../constants/search.constants';
import { useAddRecent, usePeopleSearch, useRecent } from '../hooks/use-search';
import type { PersonHit } from '../schemas/search.schema';
import { parseQuery, rank } from '../utils/search.utils';

/** Per group, once something is typed. */
const SHOWN = 5;

interface SettingDef {
  icon: IconComponent;
  /** Applies at once, or a page to open. */
  apply: Partial<Preferences> | string;
  on: (p: Preferences) => boolean;
}

const SETTINGS: Record<SearchSettingKey, SettingDef> = {
  themeDark: { icon: MoonIcon, apply: { theme: 'dark' }, on: (p) => p.theme === 'dark' },
  themeLight: { icon: SunIcon, apply: { theme: 'light' }, on: (p) => p.theme === 'light' },
  themeSystem: { icon: MonitorIcon, apply: { theme: 'system' }, on: (p) => p.theme === 'system' },
  clock12: { icon: ClockIcon, apply: { clock24h: false }, on: (p) => !p.clock24h },
  clock24: { icon: ClockIcon, apply: { clock24h: true }, on: (p) => p.clock24h },
  weekMonday: { icon: CalendarWeekIcon, apply: { weekStart: 1 }, on: (p) => p.weekStart === 1 },
  weekSunday: { icon: CalendarWeekIcon, apply: { weekStart: 0 }, on: (p) => p.weekStart === 0 },
  notificationChoices: {
    icon: SettingsIcon,
    apply: `${ROUTES.settings}?tab=notifications`,
    on: () => false,
  },
  password: { icon: KeyIcon, apply: `${ROUTES.settings}?tab=sign-in`, on: () => false },
  sessions: { icon: KeyIcon, apply: `${ROUTES.settings}?tab=sign-in`, on: () => false },
};

const icon = (Icon: IconComponent) => createElement(Icon, { size: 15 });

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);
const noSubscribe = () => () => undefined;

interface GlobalSearchProps {
  roles: readonly RoleKey[];
  flags: Partial<Record<NavFlag, boolean>>;
}

/** ⌘K: people, pages, things to do and settings, from anywhere. The sidebar's search box opens it. */
export function GlobalSearch({ roles, flags }: GlobalSearchProps) {
  const t = useTranslations('search');
  const tn = useTranslations('nav');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState('');
  const mac = useSyncExternalStore(noSubscribe, isMac, () => true);
  const { mode, text } = parseQuery(raw);
  const people = usePeopleSearch(text, open && mode !== 'actions');
  const recent = useRecent(open);
  const addRecent = useAddRecent();
  const { preferences, change } = useChangePreferences();

  const allowed = (needs: readonly RoleKey[]) =>
    needs.length === 0 || needs.some((role) => roles.includes(role));

  const remember = (
    kind: RecentKind,
    ref: string,
    extra?: { label: string; detail: string; href: string },
  ) =>
    addRecent.mutate({
      kind,
      ref,
      label: extra?.label ?? null,
      detail: extra?.detail ?? null,
      href: extra?.href ?? null,
    });

  // ---- The built-in items ----

  const pages = NAV_ITEMS.filter((item) => allowed(item.roles) && (!item.when || flags[item.when]));
  const pageItem = (item: NavItem, group: string): CommandItem => ({
    id: `page:${item.key}`,
    group,
    label: tn(item.key),
    description: tn(`sections.${item.section}`),
    icon: icon(NAV_ICONS[item.key]),
    shortcut: t('kinds.page'),
    onSelect: () => {
      remember('page', item.key);
      router.push(item.href);
    },
  });

  const actions = SEARCH_ACTIONS.filter((a) => allowed(a.roles));
  const actionItem = (a: SearchAction, group: string): CommandItem => ({
    id: `action:${a.key}`,
    group,
    label: t(`actions.${a.key}.label`),
    description: t(`actions.${a.key}.hint`),
    icon: icon(BoltIcon),
    shortcut: t('kinds.action'),
    onSelect: () => {
      remember('action', a.key);
      router.push(a.href);
    },
  });

  const settingItem = (key: SearchSettingKey, group: string): CommandItem => {
    const def = SETTINGS[key];
    return {
      id: `setting:${key}`,
      group,
      label: t(`settings.${key}.label`),
      description: t(`settings.${key}.hint`),
      icon: icon(def.icon),
      shortcut: def.on(preferences) ? t('on') : t('kinds.setting'),
      onSelect: () => {
        remember('setting', key);
        if (typeof def.apply === 'string') router.push(def.apply);
        else void change(def.apply);
      },
    };
  };

  const personItem = (p: PersonHit, group: string): CommandItem => {
    const href = p.exited ? ROUTES.employee(p.id) : ROUTES.person(p.id);
    const detail = [p.title, p.team ?? p.department, p.location].join(' · ');
    return {
      id: `person:${p.id}`,
      group,
      label: p.name,
      description: p.matchedSkill ? `${detail} · ${p.matchedSkill}` : detail,
      icon: <PersonAvatar id={p.id} name={p.name} size="sm" className="size-7 text-[10px]" />,
      shortcut: p.exited ? t('left') : p.myReport ? t('yourTeam') : t('kinds.person'),
      onSelect: () => {
        remember('person', p.id, { label: p.name, detail, href });
        router.push(href);
      },
    };
  };

  // ---- What to show ----

  const items: CommandItem[] = [];
  if (text.length === 0 && mode === 'all') {
    const g = t('groups.recent');
    for (const r of recent.data?.recent ?? []) {
      if (r.kind === 'person' && r.label && r.href) {
        const href = r.href;
        items.push({
          id: `recent:person:${r.ref}`,
          group: g,
          label: r.label,
          description: r.detail ?? undefined,
          icon: <PersonAvatar id={r.ref} name={r.label} size="sm" className="size-7 text-[10px]" />,
          shortcut: t('kinds.person'),
          onSelect: () => {
            remember('person', r.ref, { label: r.label ?? '', detail: r.detail ?? '', href });
            router.push(href);
          },
        });
      }
      const page = r.kind === 'page' ? pages.find((p) => p.key === r.ref) : undefined;
      if (page) items.push({ ...pageItem(page, g), id: `recent:page:${page.key}` });
      const action = r.kind === 'action' ? actions.find((a) => a.key === r.ref) : undefined;
      if (action) items.push({ ...actionItem(action, g), id: `recent:action:${action.key}` });
      const setting = r.kind === 'setting' ? SEARCH_SETTINGS.find((s) => s === r.ref) : undefined;
      if (setting) items.push({ ...settingItem(setting, g), id: `recent:setting:${setting}` });
    }
    for (const a of actions.filter((x) => x.quick)) items.push(actionItem(a, t('groups.quick')));
  } else {
    if (mode !== 'actions') {
      for (const p of people.data?.people ?? []) items.push(personItem(p, t('groups.people')));
    }
    if (mode !== 'people') {
      rank(pages, text, (p) => [tn(p.key), []])
        .slice(0, SHOWN)
        .forEach((p) => items.push(pageItem(p, t('groups.pages'))));
      rank(actions, text, (a) => [
        t(`actions.${a.key}.label`),
        t(`actions.${a.key}.keywords`).split(','),
      ])
        .slice(0, SHOWN)
        .forEach((a) => items.push(actionItem(a, t('groups.actions'))));
      rank(SEARCH_SETTINGS, text, (s) => [
        t(`settings.${s}.label`),
        t(`settings.${s}.keywords`).split(','),
      ])
        .slice(0, SHOWN)
        .forEach((s) => items.push(settingItem(s, t('groups.settings'))));
    }
  }

  const waiting = people.isFetching && items.length === 0;

  return (
    <>
      <Button
        variant="outline"
        className="text-subtle w-full justify-start gap-2 font-normal"
        onClick={() => setOpen(true)}
      >
        <SearchIcon size={15} aria-hidden />
        <span className="flex-1 text-left">{t('button')}</span>
        <Kbd>{mac ? '⌘K' : 'Ctrl K'}</Kbd>
      </Button>
      <CommandPalette
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setRaw('');
        }}
        // Ids by position: cmdk remembers the highlighted id, and keeps the first row highlighted
        // as results arrive only if that id is still there.
        items={items.map((item, i) => ({ ...item, id: `slot-${i}` }))}
        filter={false}
        onQueryChange={setRaw}
        placeholder={t('placeholder')}
        emptyText={waiting ? t('searching') : t('nothing', { query: text || raw })}
      />
    </>
  );
}
