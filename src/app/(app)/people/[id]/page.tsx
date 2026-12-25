import { Suspense } from 'react';
import { ProfileScreen } from '@/features/people';
import { PersonProjectsCard } from '@/features/projects';

interface ProfilePageProps {
  params: Promise<{ id: string }>;
}

async function ProfileFromParams({ params }: ProfilePageProps) {
  const { id } = await params;
  return <ProfileScreen employeeId={id} projectsCard={<PersonProjectsCard employeeId={id} />} />;
}

export default function ProfilePage({ params }: ProfilePageProps) {
  return (
    <Suspense fallback={null}>
      <ProfileFromParams params={params} />
    </Suspense>
  );
}
