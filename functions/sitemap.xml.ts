import type { CloudflareEnv } from '../types/env'
import { listPosts } from '../server/posts/service'

function escapeXml(input: string) {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** 将任意日期字符串转为 W3C datetime（解析失败返回 null） */
function toW3CDate(input?: string | null) {
  if (!input)
    return null
  const d = new Date(input)
  if (Number.isNaN(d.getTime()))
    return null
  return d.toISOString()
}

interface SitemapEntry {
  loc: string
  lastmod?: string | null
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
  priority?: number
}

function buildUrl(entry: SitemapEntry) {
  const parts = [`    <loc>${escapeXml(entry.loc)}</loc>`]
  if (entry.lastmod)
    parts.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`)
  if (entry.changefreq)
    parts.push(`    <changefreq>${entry.changefreq}</changefreq>`)
  if (typeof entry.priority === 'number')
    parts.push(`    <priority>${entry.priority.toFixed(1)}</priority>`)
  return `  <url>\n${parts.join('\n')}\n  </url>`
}

export async function onRequest(context: { request: Request, env: CloudflareEnv }) {
  const siteUrl = (context.env.SITE_URL || new URL(context.request.url).origin).replace(/\/$/, '')

  const { posts } = await listPosts(context.env, { pageSize: 200 })
  const latestPost = posts[0]
  const latestMod = toW3CDate(latestPost?.updated || latestPost?.date)

  const entries: SitemapEntry[] = []

  // 首页
  entries.push({
    loc: `${siteUrl}/`,
    lastmod: latestMod,
    changefreq: 'daily',
    priority: 1.0,
  })

  // 固定页面
  const staticPages: Array<{ path: string, freq: SitemapEntry['changefreq'], priority: number }> = [
    { path: '/archives', freq: 'weekly', priority: 0.8 },
    { path: '/categories', freq: 'weekly', priority: 0.8 },
    { path: '/tags', freq: 'weekly', priority: 0.8 },
    { path: '/files', freq: 'weekly', priority: 0.5 },
    { path: '/gallery', freq: 'weekly', priority: 0.6 },
    { path: '/links', freq: 'weekly', priority: 0.6 },
    { path: '/navigation', freq: 'monthly', priority: 0.5 },
    { path: '/comment', freq: 'weekly', priority: 0.5 },
    { path: '/about', freq: 'monthly', priority: 0.6 },
    { path: '/search', freq: 'monthly', priority: 0.4 },
  ]
  for (const page of staticPages) {
    entries.push({
      loc: `${siteUrl}${page.path}`,
      lastmod: latestMod,
      changefreq: page.freq,
      priority: page.priority,
    })
  }

  // 文章
  for (const post of posts) {
    entries.push({
      loc: `${siteUrl}${post.path}`,
      lastmod: toW3CDate(post.updated || post.date),
      changefreq: 'monthly',
      priority: 0.7,
    })
  }

  // 分类（站点使用 /categories?category=xxx，支持 a/b 层级）与标签（/tags?tag=xxx）
  const categories = new Map<string, string | null>()
  const tags = new Map<string, string | null>()
  for (const post of posts) {
    const mod = toW3CDate(post.updated || post.date)
    const catList = Array.isArray(post.categories)
      ? post.categories
      : (post.categories ? [post.categories] : [])
    for (const c of catList) {
      if (!categories.has(c) || !categories.get(c))
        categories.set(c, mod)
    }
    const tagList = Array.isArray(post.tags) ? post.tags : []
    for (const t of tagList) {
      if (!tags.has(t) || !tags.get(t))
        tags.set(t, mod)
    }
  }
  for (const [name, mod] of categories) {
    entries.push({
      loc: `${siteUrl}/categories?category=${encodeURIComponent(name)}`,
      lastmod: mod,
      changefreq: 'weekly',
      priority: 0.5,
    })
  }
  for (const [name, mod] of tags) {
    entries.push({
      loc: `${siteUrl}/tags?tag=${encodeURIComponent(name)}`,
      lastmod: mod,
      changefreq: 'weekly',
      priority: 0.5,
    })
  }

  const urls = entries.map(buildUrl).join('\n')
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
    },
  })
}
