'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'

interface PublicConfig {
  title: string
  videoUrl: string
  videoDurationSeconds: number
  demoMode: boolean
}

/** YouTube URL → embed URL 変換（限定公開対応） */
function toEmbedUrl(url: string): string {
  if (!url) return ''
  const m = url.match(/(?:youtu\.be\/|v=|\/embed\/)([A-Za-z0-9_-]{11})/)
  if (m) return `https://www.youtube.com/embed/${m[1]}?autoplay=1&rel=0`
  return url
}

export default function WatchPage() {
  const router = useRouter()
  const [id, setId] = useState<string | null>(null)
  const [config, setConfig] = useState<PublicConfig | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [loading, setLoading] = useState(true)
  const startedAtRef = useRef<number>(Date.now())
  const lastReportRef = useRef<number>(0)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    setId(params.get('id'))
    fetch('/api/webinar/public/config')
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setConfig(d.data)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  // 1秒ごとに経過時間更新（demo_modeで60倍速）
  useEffect(() => {
    if (!config) return
    const speed = config.demoMode ? 60 : 1
    const t = setInterval(() => {
      const newElapsed = Math.floor(((Date.now() - startedAtRef.current) / 1000) * speed)
      setElapsed(newElapsed)
    }, 1000)
    return () => clearInterval(t)
  }, [config])

  // 30秒ごとに進捗を送信
  useEffect(() => {
    if (!config || !id || elapsed === 0) return
    const reportInterval = 30
    if (elapsed - lastReportRef.current >= reportInterval) {
      lastReportRef.current = elapsed
      const isCompleted = config.videoDurationSeconds > 0 && elapsed >= config.videoDurationSeconds
      fetch('/api/webinar/public/view-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationId: id,
          watchedSeconds: elapsed,
          lastPositionSeconds: elapsed,
          isCompleted,
        }),
      }).catch(() => {})
      if (isCompleted) {
        setTimeout(() => router.push(`/w/survey?id=${encodeURIComponent(id)}`), 1500)
      }
    }
  }, [elapsed, config, id, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <p className="text-white">読み込み中...</p>
      </div>
    )
  }

  const embedUrl = toEmbedUrl(config?.videoUrl ?? '')

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <header className="px-4 py-3 border-b border-gray-800">
        <h1 className="text-base font-bold">{config?.title || 'ウェビナー'}</h1>
      </header>

      <main className="flex-1 flex items-center justify-center p-2 sm:p-4">
        <div className="w-full max-w-5xl aspect-video bg-gray-900 rounded-lg overflow-hidden">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              className="w-full h-full"
              allow="autoplay; encrypted-media"
              allowFullScreen
              title="webinar video"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
              動画URLが未設定です。管理画面からvideo_urlを登録してください。
            </div>
          )}
        </div>
      </main>

      <footer className="px-4 py-2 text-center text-xs text-gray-500 border-t border-gray-800">
        進捗 {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}
        {config && config.videoDurationSeconds > 0 && ` / ${Math.floor(config.videoDurationSeconds / 60)}:${String(config.videoDurationSeconds % 60).padStart(2, '0')}`}
        {config?.demoMode && <span className="ml-2 px-2 py-0.5 bg-yellow-600 rounded">DEMO 60x</span>}
      </footer>
    </div>
  )
}
