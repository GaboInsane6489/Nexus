import React from 'react';
import { getCurrentUserProfile } from '@/modules/iam';
import {
  getCurriculumDagSnapshot,
  listUserCompletedCourseIds,
  CatalogDagExplorerClient,
} from '@/modules/catalog';

interface LearningPathsDagPageProps {
  searchParams: Promise<{ path?: string }>;
}

export default async function LearningPathsDagPage({
  searchParams,
}: LearningPathsDagPageProps) {
  const [{ path: initialPathSlug }, currentUser] = await Promise.all([
    searchParams,
    getCurrentUserProfile(),
  ]);
  const [snapshot, completedCourseIds] = await Promise.all([
    getCurriculumDagSnapshot(),
    currentUser ? listUserCompletedCourseIds(currentUser.id) : Promise.resolve([]),
  ]);

  return (
    <CatalogDagExplorerClient
      terms={snapshot.terms}
      paths={snapshot.paths}
      courses={snapshot.courses}
      edges={snapshot.edges}
      pathItems={snapshot.pathItems}
      coursePathIds={snapshot.coursePathIds}
      initialPathSlug={initialPathSlug}
      userRole={currentUser?.role ?? 'student'}
      completedCourseIds={completedCourseIds}
    />
  );
}
