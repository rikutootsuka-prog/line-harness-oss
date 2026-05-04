'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'

interface PublicConfig {
  title: string
  videoUrl: string
  videoDurationSeconds: number
  demoMode: boolean
  inlineCtaAtSeconds: number
  inlineCtaLabel: string
  inlineCtaUrl: string
}

interface ChatMessage {
  id: string
  timestampSec: number
  name: string
  comment: string
}

const BRAND_ACCENT = '#E87A1E'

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
  const [chatPool, setChatPool] = useState<ChatMessage[]>([])
  const [visibleChat, setVisibleChat] = useState<ChatMessage[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [loading, setLoading] = useState(true)
  const startedAtRef = useRef<number>(Date.now())
  const lastReportRef = useRef<number>(0)
  const lastChatIndexRef = useRef<number>(0)
  const chatScrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    setId(params.get('id'))
    Promise.all([
      fetch('/api/webinar/public/config').then((r) => r.json()),
      fetch('/api/webinar/public/chat-messages').then((r) => r.json()),
    ])
      .then(([cfgRes, chatRes]) => {
        if (cfgRes.success) setConfig(cfgRes.data)
        if (chatRes.success) setChatPool(chatRes.data ?? [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  // elapsed 更新（demo_mode で60倍速）
  useEffect(() => {
    if (!config) return
    const speed = config.demoMode ? 60 : 1
    const t = setInterval(() => {
      const newElapsed = Math.floor(((Date.now() - startedAtRef.current) / 1000) * speed)
      setElapsed(newElapsed)
    }, 1000)
    return () => clearInterval(t)
  }, [config])

  // ★1 チャット表示制御: elapsed >= timestampSec のメッセージを順次表示
  useEffect(() => {
    if (chatPool.length === 0) return
    let idx = lastChatIndexRef.current
    const newToShow: ChatMessage[] = []
    while (idx < chatPool.length && chatPool[idx].timestampSec <= elapsed) {
      newToShow.push(chatPool[idx])
      idx++
    }
    if (newToShow.length > 0) {
      lastChatIndexRef.current = idx
      setVisibleChat((prev) => [...prev, ...newToShow])
    }
  }, [elapsed, chatPool])

  // チャット自動スクロール
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
    }
  }, [visibleChat])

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

  // ★2 インラインCTAクリック処理
  const handleInlineCtaClick = async () => {
    if (!id || !config) return
    fetch('/api/webinar/public/survey', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ registrationId: id, ctaClicked: 'main' }),
    }).catch(() => {})
    if (config.inlineCtaUrl) {
      window.location.href = config.inlineCtaUrl
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <p className="text-white">読み込み中...</p>
      </div>
    )
  }

  const embedUrl = toEmbedUrl(config?.videoUrl ?? '')
  const showInlineCta =
    !!config &&
    config.inlineCtaAtSeconds > 0 &&
    elapsed >= config.inlineCtaAtSeconds &&
    !!config.inlineCtaLabel

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <header className="px-4 py-3 border-b border-gray-800 flex items-center justify-between">
        <h1 className="text-base font-bold truncate">{config?.title || 'ウェビナー'}</h1>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span className="inline-block w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
          LIVE
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row p-2 sm:p-4 gap-3">
        {/* 動画 + ★2 動画下インラインCTA */}
        <div className="flex-1 lg:flex-[3] flex flex-col gap-3">
          <div className="w-full aspect-video bg-gray-900 rounded-lg overflow-hidden">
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

          {showInlineCta && (
            <button
              onClick={handleInlineCtaClick}
              className="w-full py-4 rounded-lg text-white font-bold transition-all webinar-fade-in shadow-lg hover:opacity-90"
              style={{ background: BRAND_ACCENT }}
            >
              ⚡ {config!.inlineCtaLabel}
            </button>
          )}
        </div>

        {/* ★1 チャット風サイドバー */}
        <aside
          className="lg:flex-1 lg:max-w-xs bg-gray-900 rounded-lg flex flex-col overflow-hidden border border-gray-800"
          style={{ minHeight: 200, maxHeight: 'calc(100vh - 180px)' }}
        >
          <div className="px-3 py-2 border-b border-gray-800 text-xs text-gray-400 font-semibold flex items-center justify-between">
            <span>💬 ライブチャット</span>
            <span>{visibleChat.length}件</span>
          </div>
          <div ref={chatScrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3 text-xs">
            {visibleChat.length === 0 ? (
              <p className="text-gray-600 text-center py-6">セミナー開始後、コメントが流れます</p>
            ) : (
              visibleChat.map((m) => (
                <div key={m.id} className="webinar-fade-in">
                  <p className="text-emerald-400 font-semibold text-[11px] mb-0.5">{m.name}</p>
                  <p className="text-gray-200 leading-snug">{m.comment}</p>
                </div>
              ))
            )}
          </div>
        </aside>
      </main>

      <footer className="px-4 py-2 text-center text-xs text-gray-500 border-t border-gray-800">
        進捗 {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}
        {config && config.videoDurationSeconds > 0 &&
          ` / ${Math.floor(config.videoDurationSeconds / 60)}:${String(config.videoDurationSeconds % 60).padStart(2, '0')}`}
        {config?.demoMode && <span className="ml-2 px-2 py-0.5 bg-yellow-600 rounded">DEMO 60x</span>}
      </footer>

      <style>{`
        @keyframes webinarFadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .webinar-fade-in {
          animation: webinarFadeIn 0.4s ease-out forwards;
        }
      `}</style>
    </div>
  )
}
