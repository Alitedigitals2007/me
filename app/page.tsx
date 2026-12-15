import HomeScreen from '@/components/site/HomeScreen';
import { getSettings } from '@/lib/settings';
import { getAllProjects, getPublishedPosts } from '@/lib/data';
import { getCerts } from '@/lib/certs';
import type { BlogPost, Project } from '@/lib/types';

export const dynamic = 'force-dynamic';

// RSC -> client props must be plain serializable data (pg returns Date objects)
function plain<T>(rows: T[]): T[] {
  return JSON.parse(JSON.stringify(rows)) as T[];
}

export default async function HomePage() {
  const [settings, allProjects, posts, certs] = await Promise.all([
    getSettings(),
    getAllProjects(),
    getPublishedPosts(),
    getCerts()
  ]);

  const featured = allProjects.filter((p) => p.featured).slice(0, 3);
  const showcase = (featured.length > 0 ? featured : allProjects.slice(0, 3));

  return (
    <HomeScreen
      settings={settings}
      projects={plain<Project>(showcase)}
      workCount={allProjects.length}
      posts={plain<BlogPost>(posts.slice(0, 3))}
      certTitles={certs.map((c) => c.title).filter(Boolean).slice(0, 10)}
    />
  );
}
