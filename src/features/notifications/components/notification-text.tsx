import Link from 'next/link';
import type { Notification } from '../schemas/notifications.schema';

/** "Rahul Verma asked for casual leave…", with the name in bold; opens the link when there is one. */
export function NotificationText({
  item,
  onOpen,
}: {
  item: Pick<Notification, 'lead' | 'bold' | 'rest' | 'link'>;
  onOpen?: () => void;
}) {
  const sentence = (
    <>
      {item.lead}
      <strong className="font-semibold">{item.bold}</strong>
      {item.rest}
    </>
  );
  if (!item.link) return <span>{sentence}</span>;
  return (
    <Link href={item.link} onClick={onOpen} className="hover:underline">
      {sentence}
    </Link>
  );
}
