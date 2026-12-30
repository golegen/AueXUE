import type { Plugin } from 'vite'

export interface VaInsightScriptOptions {
  /** 统计脚本地址（含 siteId 查询参数） */
  src: string
}

/**
 * 将统计脚本注入到 <head> 的最前面，确保它最先被解析和加载。
 *
 * <script defer> 不阻塞 HTML 解析，会在文档解析完成后、DOMContentLoaded 之前
 * 按顺序执行；放在 <head> 开头可尽早开始下载，同时不影响首屏渲染。
 */
export function vaInsightScript(options: VaInsightScriptOptions): Plugin {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const tag = `<script defer src="${esc(options.src)}"></script>`

  return {
    name: 'va-insight-script',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (html.includes('insightweb.bidexin.com'))
          return html
        // 注入到 <head> 之后的最前面
        if (html.includes('<head>'))
          return html.replace('<head>', `<head>\n  ${tag}`)
        return html
      },
    },
  }
}
