'use client';

import { useFormatter, useNow, useTranslations } from 'next-intl';
import {
  EmptyState,
  SkeletonProfile,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { BriefcaseIcon, FolderIcon, UserIcon } from '@kineticui/icons';
import { ActivityTab } from '../components/activity-tab';
import { PROFILE_CONTAINER_CLASS, PROFILE_TAB_CLASS } from '../constants/people.constants';
import { AskMeAboutCard } from '../components/ask-me-about-card';
import { ContactCard } from '../components/contact-card';
import { MarkdownSection } from '../components/markdown-section';
import { OrgSnippetCard } from '../components/org-snippet-card';
import { ProfileCover } from '../components/profile-cover';
import { ProfileFacts } from '../components/profile-facts';
import { ProfileHeaderEditor } from '../components/profile-header-editor';
import { ProfileIdentity } from '../components/profile-identity';
import { QuickActions } from '../components/quick-actions';
import { RecentMomentsCard } from '../components/recent-moments-card';
import { SkillsCard } from '../components/skills-card';
import { ThisWeekCard } from '../components/this-week-card';
import { TopSkillsCard } from '../components/top-skills-card';
import { WorkDetailsCard } from '../components/work-details-card';
import { ProfileSection, ProfileTab } from '../enums/profile.enums';
import { useProfileDetails, useProfileOverview } from '../hooks/use-my-profile';
import { useProfile } from '../hooks/use-profile';
import { useProfileTab } from '../hooks/use-profile-tab';
import { parseProfileTab, todayStatus, type MarkdownSectionKey } from '../utils/profile.utils';

interface ProfileScreenProps {
  employeeId: string;
}

export function ProfileScreen({ employeeId }: ProfileScreenProps) {
  const t = useTranslations('people.profile');
  const tc = useTranslations('people.card');
  const format = useFormatter();
  const now = useNow();
  const profile = useProfile(employeeId);
  const details = useProfileDetails(employeeId);
  // Not awaited: the page shows without it; its cards and the status pill fill in when it arrives.
  const overview = useProfileOverview(employeeId);
  const { tab, setTab } = useProfileTab();

  if (profile.isPending || details.isPending) {
    return (
      <div className="p-8">
        <SkeletonProfile />
      </div>
    );
  }

  if (profile.isError || details.isError || !details.data) {
    return (
      <div className="p-8">
        <EmptyState
          icon={<UserIcon />}
          title={t('notFoundTitle')}
          description={t('notFoundDescription')}
        />
      </div>
    );
  }

  const person = profile.data;
  const info = details.data;
  const empty = info.isMe ? 'emptyMine' : 'empty';
  const today = overview.data ? todayStatus(overview.data.week, info.officeTimeZone) : null;
  const markdownEditor = (section: MarkdownSectionKey) =>
    info.isMe ? { employeeId, section } : undefined;

  return (
    <div className="flex flex-col pb-10">
      <ProfileCover officeName={person.location} officeTimeZone={info.officeTimeZone} />

      <div className={cn(PROFILE_CONTAINER_CLASS, 'flex flex-col gap-5')}>
        <ProfileIdentity
          employeeId={employeeId}
          name={person.name}
          title={person.title}
          details={info}
          today={today}
          actions={
            info.isMe ? (
              <ProfileHeaderEditor employeeId={employeeId} details={info} />
            ) : (
              <QuickActions employeeId={employeeId} email={person.email} details={info} />
            )
          }
        />

        <ProfileFacts
          department={person.department}
          homeCity={info.homeCity}
          office={person.location}
          desk={info.desk}
          joinDate={person.joinDate}
          birthday={info.birthday}
          officeTimeZone={info.officeTimeZone}
        />

        <Tabs
          value={tab}
          defaultValue={ProfileTab.Overview}
          onValueChange={(value) => setTab(parseProfileTab(value))}
          className="mt-1 gap-5"
        >
          <TabsList aria-label={t('tabs.label')} className="gap-4">
            <TabsTrigger className={PROFILE_TAB_CLASS} value={ProfileTab.Overview}>
              {t('tabs.overview')}
            </TabsTrigger>
            <TabsTrigger className={PROFILE_TAB_CLASS} value={ProfileTab.About}>
              {t('tabs.about')}
            </TabsTrigger>
            <TabsTrigger className={PROFILE_TAB_CLASS} value={ProfileTab.Skills}>
              {t('tabs.skills', { count: info.skills.length })}
            </TabsTrigger>
            <TabsTrigger className={PROFILE_TAB_CLASS} value={ProfileTab.Activity}>
              {t('tabs.activity')}
            </TabsTrigger>
          </TabsList>

          <TabsContent value={ProfileTab.Overview}>
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
              <div className="flex min-w-0 flex-col gap-5">
                <MarkdownSection
                  title={tc('sections.responsibilities')}
                  icon={<BriefcaseIcon />}
                  markdown={info.responsibilitiesMd}
                  emptyText={tc(`${empty}.responsibilities`)}
                  editor={markdownEditor(ProfileSection.Responsibilities)}
                />
                <MarkdownSection
                  title={tc('sections.projects')}
                  icon={<FolderIcon />}
                  markdown={info.projectsMd}
                  emptyText={tc(`${empty}.projects`)}
                  editor={markdownEditor(ProfileSection.Projects)}
                />
                <TopSkillsCard
                  skills={info.skills}
                  emptyText={tc(`${empty}.skills`)}
                  onShowAll={() => setTab(ProfileTab.Skills)}
                />
                {overview.data ? (
                  <RecentMomentsCard
                    moments={overview.data.recentMoments}
                    isMe={info.isMe}
                    onShowAll={() => setTab(ProfileTab.Activity)}
                  />
                ) : (
                  <Skeleton className="h-48 rounded-2xl" />
                )}
              </div>

              <aside className="flex min-w-0 flex-col gap-5">
                <ContactCard email={person.email} details={info} />

                {overview.data ? (
                  <>
                    <OrgSnippetCard
                      person={{
                        id: employeeId,
                        name: person.name,
                        title: person.title,
                        photoVersion: info.photoVersion,
                      }}
                      overview={overview.data}
                    />
                    <ThisWeekCard week={overview.data.week} officeTimeZone={info.officeTimeZone} />
                  </>
                ) : (
                  <Skeleton className="h-64 rounded-2xl" />
                )}

                <WorkDetailsCard person={person} />
              </aside>
            </div>
          </TabsContent>

          <TabsContent value={ProfileTab.About}>
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
              <MarkdownSection
                title={tc('sections.about')}
                markdown={info.aboutMd}
                emptyText={tc(`${empty}.about`)}
                editor={markdownEditor(ProfileSection.About)}
              />
              <AskMeAboutCard employeeId={employeeId} topics={info.askMeAbout} isMe={info.isMe} />
            </div>
          </TabsContent>

          <TabsContent value={ProfileTab.Skills}>
            <SkillsCard
              skills={info.skills}
              emptyText={tc(`${empty}.skills`)}
              editor={info.isMe ? { employeeId } : undefined}
            />
          </TabsContent>

          <TabsContent value={ProfileTab.Activity}>
            <ActivityTab employeeId={employeeId} isMe={info.isMe} />
          </TabsContent>
        </Tabs>

        <footer className="text-subtle flex items-center gap-2 text-xs">
          <span>
            {info.updatedAt
              ? tc('lastUpdated', { when: format.relativeTime(new Date(info.updatedAt), now) })
              : tc('neverUpdated')}
          </span>
          <span aria-hidden>·</span>
          <button
            type="button"
            onClick={() => setTab(ProfileTab.Activity)}
            className="text-accent hover:underline"
          >
            {tc('viewHistory')}
          </button>
        </footer>
      </div>
    </div>
  );
}
