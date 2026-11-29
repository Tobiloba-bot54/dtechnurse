// File: DTECHNURSE-SITE-main/app/store/category/[slug]/page.tsx
import { notFound } from 'next/navigation';
import { getCategoryBySlug } from '@/lib/services/store/catalog';
import { StoreBrowser } from '@/components/store/store-browser';
import { getDisplayImage } from '@/lib/media';

export const revalidate = 60;
type Params = { slug: string };

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category || !category.isActive) return { title: 'Category not found | DTECHNURSE' };
  const title = `${category.name} | DTECHNURSE Store`;
  const description = category.description || `Shop ${category.name} products at the DTECHNURSE store.`;
  const imageUrl = getDisplayImage(null);
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', images: [{ url: imageUrl, alt: category.name }] },
    twitter: { card: 'summary_large_image', title, description, images: [imageUrl] },
  };
}

export default async function StoreCategoryPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category || !category.isActive) notFound();
  return (
    <main className="content-page store-shell">
      <span className="eyebrow">STORE CATEGORY</span>
      <h1>{category.name}</h1>
      {category.description && <p className="lead">{category.description}</p>}
      <StoreBrowser categorySlug={category.slug} />
    </main>
  );
}
