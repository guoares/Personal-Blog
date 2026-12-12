'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { Post } from '@/lib/types';
import { PostEditorForm } from '@/components/admin/PostEditorForm';

export default function EditPostPage() {
  const params = useParams<{ id: string }>();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/admin/posts/${params.id}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setPost(d.post || null))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) return <p style={{ color: 'var(--text-muted)' }}>正在加载文章...</p>;
  if (!post) return <p style={{ color: 'var(--danger)' }}>未找到这篇文章</p>;

  return <PostEditorForm initialPost={post} />;
}
