#!/usr/bin/env node
/**
 * 将项目根目录的 robots.txt 同步到 public/，确保 valaxy build 时随静态资源一起发布到 dist/
 */
import { copyFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const src = join(root, 'robots.txt')
const dest = join(root, 'public', 'robots.txt')

if (!existsSync(src)) {
  console.log('[robots] 根目录无 robots.txt，跳过。')
  process.exit(0)
}

copyFileSync(src, dest)
console.log('[robots] 已同步 robots.txt -> public/robots.txt')
