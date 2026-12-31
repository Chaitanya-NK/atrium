'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Progress,
  SegmentedControl,
  Select,
  toast,
} from '@kineticui/ui';
import {
  CalendarIcon,
  CalendarPlusIcon,
  CameraIcon,
  DownloadIcon,
  MapPinIcon,
  PencilIcon,
  UsersIcon,
  VideoIcon,
} from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { toCsv } from '@/shared/utils/csv.utils';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { EVENTS_ENDPOINTS, NOTE_MAX, type EventAnswer } from '../constants/events.constants';
import {
  useAnswer,
  useAttendees,
  useCancelEvent,
  useGoing,
  useLinkPhotos,
  usePhotoPosts,
} from '../hooks/use-events';
import type { EventItem } from '../schemas/events.schema';
import { fullness, placeOf } from '../utils/events.utils';

const UNANSWERED = 'none';

/** The open event: details, your answer, who's going, and the organisers' tools. */
export function EventPanel({
  item,
  canManage,
  past,
}: {
  item: EventItem;
  canManage: boolean;
  past: boolean;
}) {
  const t = useTranslations('events');
  const format = useFormatter();
  const answer = useAnswer();
  const going = useGoing(item.id);
  const [note, setNote] = useState(item.myNote ?? '');
  const share = fullness(item);
  const full = item.capacity !== null && item.going >= item.capacity;
  const replyClosed = item.replyBy !== null && new Date().toISOString().slice(0, 10) > item.replyBy;
  const canAnswer = item.forMe && !past && !item.cancelled && !replyClosed;

  const when = `${format.dateTime(new Date(item.startsAt), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: APP_TIME_ZONE,
  })} – ${format.dateTime(new Date(item.endsAt), { hour: 'numeric', minute: '2-digit', timeZone: APP_TIME_ZONE })}`;

  const send = async (next: EventAnswer) => {
    const result = await answer.mutateAsync({
      id: item.id,
      answer: next,
      note: note.trim() || null,
    });
    if (!result.ok) {
      const key = `errors.${result.code}` as Parameters<typeof t>[0];
      toast.error(t.has(key) ? t(key) : t('errors.failed'));
      return;
    }
    if (next === 'going' && !result.data.hasPlace) {
      toast.info(t('toasts.waitlist', { place: (result.data.place ?? 0) - (item.capacity ?? 0) }));
    } else {
      toast.success(t(`toasts.${next}`));
    }
  };

  const status = item.cancelled
    ? { text: t('status.cancelled'), tone: 'text-danger' }
    : item.myAnswer === 'going' && item.hasPlace
      ? { text: t('status.going'), tone: 'text-success' }
      : item.myAnswer === 'going'
        ? {
            text: t('status.waitlist', { place: (item.myPlace ?? 0) - (item.capacity ?? 0) }),
            tone: 'text-info',
          }
        : replyClosed && !past
          ? { text: t('status.closed'), tone: 'text-subtle' }
          : full && !item.myAnswer && !past
            ? { text: t('status.full'), tone: 'text-subtle' }
            : null;

  return (
    <aside className="border-border bg-surface sticky top-6 flex flex-col gap-4 rounded-2xl border p-5">
      <div className="from-accent-soft to-info/10 flex h-28 items-end rounded-xl bg-gradient-to-br p-4">
        <h2 className="font-display text-xl font-semibold">{item.title}</h2>
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <span className="flex items-center gap-2.5">
          <CalendarIcon size={16} className="text-subtle" /> {when}
        </span>
        {item.mode !== 'online' ? (
          <span className="flex items-center gap-2.5">
            <MapPinIcon size={16} className="text-subtle" />
            {placeOf({ ...item, mode: 'in_person' }, t('online'), (n) => t('office', { name: n }))}
          </span>
        ) : null}
        {item.mode !== 'in_person' ? (
          <span className="flex items-center gap-2.5">
            <VideoIcon size={16} className="text-subtle" />
            {item.meetingUrl ? (
              <a
                href={item.meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="text-accent hover:underline"
              >
                {t('join')}
              </a>
            ) : (
              <span className="text-subtle">{t('linkForGoing')}</span>
            )}
          </span>
        ) : null}
        <span className="flex items-center gap-2.5">
          <UsersIcon size={16} className="text-subtle" />
          {[
            item.capacity
              ? t('counts.goingOf', { count: item.going, of: item.capacity })
              : t('counts.going', { count: item.going }),
            item.maybe ? t('counts.maybe', { count: item.maybe }) : null,
            item.waiting ? t('counts.waiting', { count: item.waiting }) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {item.replyBy ? (
          <span className="text-subtle text-xs">
            {t('replyBy', {
              day: format.dateTime(parseDateOnly(item.replyBy), {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                timeZone: DATE_ONLY_TIME_ZONE,
              }),
            })}
          </span>
        ) : null}
      </div>
      {share !== null ? <Progress value={share} size="sm" aria-label={t('placesTaken')} /> : null}
      {item.about ? (
        <p className="text-sm leading-relaxed whitespace-pre-line">{item.about}</p>
      ) : null}

      {canAnswer ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{t('areYouComing')}</span>
          <SegmentedControl
            aria-label={t('areYouComing')}
            defaultValue={UNANSWERED}
            value={item.myAnswer ?? UNANSWERED}
            onValueChange={(v) => void send(v as EventAnswer)}
            options={[
              { value: 'going', label: t('answers.going') },
              { value: 'maybe', label: t('answers.maybe') },
              { value: 'no', label: t('answers.no') },
            ]}
            className="w-full whitespace-nowrap"
          />
          <div className="flex gap-2">
            <Input
              value={note}
              maxLength={NOTE_MAX}
              placeholder={t('notePlaceholder')}
              aria-label={t('note')}
              onChange={(e) => setNote(e.target.value)}
            />
            {item.myAnswer && note.trim() !== (item.myNote ?? '') ? (
              <Button variant="outline" onClick={() => void send(item.myAnswer as EventAnswer)}>
                {t('saveNote')}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {status ? <span className={`text-sm ${status.tone}`}>{status.text}</span> : null}

      {(going.data?.people.length ?? 0) > 0 ? (
        <div className="flex items-center gap-2">
          <span className="flex -space-x-2">
            {going.data?.people.slice(0, 8).map((p) => (
              <PersonAvatar
                key={p.id}
                id={p.id}
                name={p.name}
                size="sm"
                className="ring-surface size-8 ring-2"
              />
            ))}
          </span>
          <span className="text-subtle text-xs">
            {t('whoIsGoing', {
              first: going.data?.people[0]?.name ?? '',
              count: (going.data?.people.length ?? 1) - 1,
            })}
          </span>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {!past && !item.cancelled ? (
          <Button asChild variant="outline" size="sm">
            <a href={EVENTS_ENDPOINTS.ics(item.id)} download>
              <CalendarPlusIcon size={14} /> {t('addToCalendar')}
            </a>
          </Button>
        ) : null}
        {item.photosMomentId ? (
          <Button asChild variant="outline" size="sm">
            <Link href={ROUTES.moment(item.photosMomentId)}>
              <CameraIcon size={14} /> {t('photos')}
            </Link>
          </Button>
        ) : null}
      </div>

      {canManage ? <OrganiserTools item={item} past={past} /> : null}
    </aside>
  );
}

function OrganiserTools({ item, past }: { item: EventItem; past: boolean }) {
  const t = useTranslations('events');
  const [open, setOpen] = useState(false);
  const attendees = useAttendees(item.id, open);
  const cancel = useCancelEvent();
  const link = useLinkPhotos();
  const posts = usePhotoPosts(past);

  const download = () => {
    const rows = [
      [t('csv.name'), t('csv.department'), t('csv.answer'), t('csv.place'), t('csv.note')],
    ];
    for (const a of attendees.data?.attendees ?? []) {
      rows.push([
        a.name,
        a.department,
        t(`answers.${a.answer}`),
        a.answer === 'going' ? (a.hasPlace ? t('csv.hasPlace') : t('csv.waiting')) : '',
        a.note ?? '',
      ]);
    }
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' }));
    const el = document.createElement('a');
    el.href = url;
    el.download = `${item.title.slice(0, 40)} - replies.csv`;
    el.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="border-border flex flex-col gap-3 border-t pt-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <UsersIcon size={14} /> {t('replies')}
        </Button>
        {!past && !item.cancelled ? (
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/events/${item.id}/edit`}>
                <PencilIcon size={14} /> {t('edit')}
              </Link>
            </Button>
            <ConfirmDialog
              tone="destructive"
              trigger={
                <Button variant="ghost" size="sm" className="text-danger">
                  {t('cancel')}
                </Button>
              }
              title={t('cancelTitle')}
              description={t('cancelBody')}
              confirmLabel={t('cancel')}
              onConfirm={async () => {
                const result = await cancel.mutateAsync(item.id);
                if (result.ok) toast.success(t('cancelled'));
                else toast.error(t('errors.failed'));
              }}
            />
          </>
        ) : null}
      </div>
      {past ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-subtle text-xs">{t('linkPhotos')}</span>
          <Select
            aria-label={t('linkPhotos')}
            value={item.photosMomentId ?? ''}
            placeholder={t('choosePost')}
            options={(posts.data?.posts ?? []).map((p) => ({
              value: p.id,
              label: `${p.author}: ${p.body.slice(0, 50) || t('photoCount', { count: p.photos })}`,
            }))}
            onValueChange={async (momentId) => {
              const result = await link.mutateAsync({ id: item.id, momentId });
              if (result.ok) toast.success(t('photosLinked'));
              else toast.error(t('errors.failed'));
            }}
          />
        </div>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('repliesTitle', { title: item.title })}</DialogTitle>
          </DialogHeader>
          <ul className="flex max-h-[420px] flex-col gap-1 overflow-y-auto text-sm">
            {(attendees.data?.attendees ?? []).map((a) => (
              <li key={a.id} className="border-border/60 flex items-center gap-3 border-b py-2">
                <PersonAvatar id={a.id} name={a.name} size="sm" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span>{a.name}</span>
                  <span className="text-subtle text-xs">
                    {a.department}
                    {a.note ? ` · ${a.note}` : ''}
                  </span>
                </span>
                <span className="text-muted text-xs">
                  {a.answer === 'going' && !a.hasPlace
                    ? t('csv.waiting')
                    : t(`answers.${a.answer}`)}
                </span>
              </li>
            ))}
            {attendees.data && attendees.data.attendees.length === 0 ? (
              <li className="text-subtle py-6 text-center">{t('noReplies')}</li>
            ) : null}
          </ul>
          <Button variant="outline" size="sm" className="self-start" onClick={download}>
            <DownloadIcon size={14} /> {t('downloadReplies')}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
