'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface Registration {
  id: string
  name: string
  scheduledAt: string
  status: string
}

const BRAND_PRIMARY = '#0A2949'
const BRAND_ACCENT = '#E87A1E'

function formatRemain(ms: number): { d: number; h: number; m: number; s: number } {
  if (ms < 0) ms = 0
  const total = Math.floor(ms / 1000)
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  }
}

export default function CountdownPage() {
  const router = useRouter()
  const [id, setId] = useState<string | null>(null)
  const [reg, setReg] = useState<Registration | null>(null)
  const [now, setNow] = useState(Date.now())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const _id = params.get('id')
    if (!_id) {
      setError('id が指定されていません')
      setLoading(false)
      return
    }
    setId(_id)
    fetch(`/api/webinar/public/registrations/${encodeURIComponent(_id)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setReg(d.data)
        else setError(d.error || '登録情報が見つかりません')
      })
      .catch(() => setError('通信エラー'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (!reg || !id) return
    const target = new Date(reg.scheduledAt).getTime()
    if (now >= target) {
      router.push(`/w/watch?id=${encodeURIComponent(id)}`)
    }
  }, [reg, id, now, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#f5f7fa' }}>
        <p className="text-gray-500">読み込み中...</p>
      </div>
    )
  }

  if (error || !reg) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: '#f5f7fa' }}>
        <div className="bg-white rounded-2xl p-8 max-w-md text-center">
          <p className="text-red-600 font-bold mb-4">エラー</p>
          <p className="text-sm text-gray-600">{error || '登録情報が見つかりません'}</p>
        </div>
      </div>
    )
  }

  const target = new Date(reg.scheduledAt).getTime()
  const remain = formatRemain(target - now)

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8" style={{ background: '#f5f7fa' }}>
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-sm p-6 sm:p-12 text-center">
        <p className="text-sm text-gray-500 mb-2">{reg.name} 様</p>
        <h1 className="text-xl sm:text-2xl font-bold mb-8" style={{ color: BRAND_PRIMARY }}>
          ご予約ありがとうございます<br />
          <span className="text-sm font-normal text-gray-600">開始まで残り</span>
        </h1>

        <div className="grid grid-cols-4 gap-2 sm:gap-4 mb-8">
          {[
            { label: '日', value: remain.d },
            { label: '時間', value: remain.h },
            { label: '分', value: remain.m },
            { label: '秒', value: remain.s },
          ].map((b) => (
            <div key={b.label} className="bg-gray-50 rounded-xl p-3 sm:p-6">
              <div className="text-2xl sm:text-5xl font-bold tabular-nums" style={{ color: BRAND_ACCENT }}>
                {String(b.value).padStart(2, '0')}
              </div>
              <div className="text-xs sm:text-sm text-gray-500 mt-1">{b.label}</div>
            </div>
          ))}
        </div>

        <p className="text-sm text-gray-600">
          開始時刻になりますと自動的に視聴ページへ移動します。<br />
          このページを開いたままお待ちください。
        </p>

        <p className="text-xs text-gray-400 mt-8">
          開始予定: {new Date(reg.scheduledAt).toLocaleString('ja-JP')}
        </p>
      </div>
    </div>
  )
}
