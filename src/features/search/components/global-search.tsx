'use client';

import { createElement, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button, CommandPalette, Kbd, type CommandItem } from '@kineticui/ui';
import {
  BellClockIcon,
  BoltIcon,
  BookCheckIcon,
  BookOpenIcon,
  CalendarWeekIcon,
  ClockIcon,
  HeadsetIcon,
  KanbanIcon,
  KeyIcon,
  LaptopIcon,
  LayersIcon,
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
  SUGGESTION_HREF,
  type RecentKind,
  type RecordKind,
  type SearchAction,
  type SearchSettingKey,
} from '../constants/search.constants';
import {
  useAddRecent,
  usePeopleSearch,
  useRecent,
  useRecordSearch,
  useSuggestions,
} from '../hooks/use-search';
import type { PersonHit, RecordHit } from '../schemas/search.schema';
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

const RECORD_ICONS: Record<RecordKind, IconComponent> = {
  project: KanbanIcon,
  team: LayersIcon,
  ticket: HeadsetIcon,
  asset: LaptopIcon,
  policy: BookCheckIcon,
  article: BookOpenIcon,
};

/** Where a record opens: the page each kind already has. Your own asset opens on My assets. */
function recordHref(r: RecordHit): string {
  switch (r.kind) {
    case 'project':
      return ROUTES.project(r.id);
    case 'team':
      return ROUTES.team(r.id);
    case 'ticket':
      return ROUTES.ticket(r.id);
    case 'asset':
      return r.mine ? ROUTES.myAssets : ROUTES.asset(r.id);
    case 'policy':
      return ROUTES.policy(r.id);
    case 'article':
      return ROUTES.knowledgeEntry(r.id);
  }
}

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
  const people = usePeopleSearch(text, open && (mode === 'all' || mode === 'people'));
  const records = useRecordSearch(text, open && (mode === 'all' || mode === 'records'));
  const recent = useRecent(open);
  const suggestions = useSuggestions(open);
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

  const recordItem = (r: RecordHit, group: string): CommandItem => {
    const href = recordHref(r);
    // A team's "status" is its department, a name; the rest are states to translate.
    const statusKey = `status.${r.kind}.${r.status}` as Parameters<typeof t>[0];
    const status = r.kind !== 'team' && t.has(statusKey) ? t(statusKey) : r.status;
    // Your own ticket or asset doesn't need your name on it.
    const person = r.mine && (r.kind === 'ticket' || r.kind === 'asset') ? null : r.person;
    const parts =
      r.kind === 'asset'
        ? [person ? t('withPerson', { name: person }) : null, status]
        : r.kind === 'project' || r.kind === 'team'
          ? [r.person ? t('lead', { name: r.person }) : null, status]
          : [person, status];
    const detail = parts.filter(Boolean).join(' · ');
    const label = r.code ? `${r.code} · ${r.title}` : r.title;
    return {
      id: `record:${r.kind}:${r.id}`,
      group,
      label,
      description: detail,
      icon: icon(RECORD_ICONS[r.kind]),
      shortcut: r.mine ? t(`mine.${r.kind}`) : t(`kinds.${r.kind}`),
      onSelect: () => {
        remember('record', `${r.kind}:${r.id}`, { label, detail, href });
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
      if (r.kind === 'record' && r.label && r.href) {
        const href = r.href;
        const kind = r.ref.split(':')[0] as RecordKind;
        items.push({
          id: `recent:record:${r.ref}`,
          group: g,
          label: r.label,
          description: r.detail ?? undefined,
          icon: icon(RECORD_ICONS[kind] ?? BoltIcon),
          shortcut: t.has(`kinds.${kind}`) ? t(`kinds.${kind}`) : undefined,
          onSelect: () => {
            remember('record', r.ref, { label: r.label ?? '', detail: r.detail ?? '', href });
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
    for (const sug of suggestions.data?.suggestions ?? []) {
      items.push({
        id: `suggestion:${sug.key}`,
        group: t('groups.suggested'),
        label: t(`suggestions.${sug.key}`, { count: sug.count }),
        icon: icon(BellClockIcon),
        shortcut: t('waiting'),
        onSelect: () => router.push(SUGGESTION_HREF[sug.key]),
      });
    }
    // Things to do fill in for someone with nothing recent yet.
    if ((recent.data?.recent.length ?? 0) === 0) {
      for (const a of actions.filter((x) => x.quick)) items.push(actionItem(a, t('groups.quick')));
    }
  } else {
    if (mode === 'all' || mode === 'people') {
      for (const p of people.data?.people ?? []) items.push(personItem(p, t('groups.people')));
    }
    if (mode === 'all' || mode === 'records') {
      for (const r of records.data?.records ?? []) items.push(recordItem(r, t(`groups.${r.kind}`)));
    }
    if (mode === 'all' || mode === 'actions') {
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

  const waiting = (people.isFetching || records.isFetching) && items.length === 0;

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
