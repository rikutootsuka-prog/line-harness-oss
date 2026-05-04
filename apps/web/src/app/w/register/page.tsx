'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface SocialProofStat {
  label: string
  value: string
}
interface Testimonial {
  quote: string
  author: string
}
interface PublicConfig {
  title: string
  description: string
  ogImageUrl: string
  socialProof: { stat1: SocialProofStat; stat2: SocialProofStat; stat3: SocialProofStat }
  testimonials: Testimonial[]
}

const BRAND_PRIMARY = '#0A2949'
const BRAND_ACCENT = '#E87A1E'

export default function WebinarRegisterPage() {
  const router = useRouter()
  const [ref, setRef] = useState('')

  const [config, setConfig] = useState<PublicConfig | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('')
  const [scheduledAt, setScheduledAt] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000)
    d.setMinutes(0, 0, 0)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search)
      setRef(sp.get('ref') ?? '')
    }
    fetch('/api/webinar/public/config')
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setConfig(d.data)
      })
      .catch(() => {})
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/webinar/public/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          company,
          scheduledAt: new Date(scheduledAt).toISOString(),
          ref: ref || undefined,
        }),
      })
      const data = await res.json()
      if (!data.success) {
        if (data.error === 'already_registered' && data.registrationId) {
          router.push(`/w/countdown?id=${encodeURIComponent(data.registrationId)}`)
          return
        }
        throw new Error(data.error || '登録に失敗しました')
      }
      router.push(`/w/countdown?id=${encodeURIComponent(data.data.id)}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : '登録に失敗しました')
    } finally {
      setSubmitting(false)
    }
  }

  const stats = config?.socialProof
  const hasStats = stats && (stats.stat1.value || stats.stat2.value || stats.stat3.value)
  const testimonials = config?.testimonials ?? []

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8" style={{ background: '#f5f7fa' }}>
      <div className="w-full max-w-lg space-y-6">
        {/* ヘッダー */}
        <div className="bg-white rounded-2xl shadow-sm p-6 sm:p-10">
          <h1 className="text-2xl sm:text-3xl font-bold mb-2" style={{ color: BRAND_PRIMARY }}>
            {config?.title || 'AIセミナー登録ページ'}
          </h1>
          <p className="text-sm text-gray-600 mb-0 leading-relaxed">
            {config?.description || '工務店経営者向けのClaude活用セミナー（無料・30分）'}
          </p>

          {/* ★4 信頼性ブロック - 統計 */}
          {hasStats && (
            <div className="mt-6 grid grid-cols-3 gap-3 pt-6 border-t border-gray-100">
              {[stats!.stat1, stats!.stat2, stats!.stat3].map((s, i) =>
                s.value ? (
                  <div key={i} className="text-center">
                    <div className="text-xl sm:text-2xl font-bold" style={{ color: BRAND_ACCENT }}>
                      {s.value}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">{s.label}</div>
                  </div>
                ) : (
                  <div key={i}></div>
                ),
              )}
            </div>
          )}
        </div>

        {/* ★4 顧客の声カード（最大2件・空文字なら非表示） */}
        {testimonials.length > 0 && (
          <div className="space-y-3">
            {testimonials.map((t, i) => (
              <div key={i} className="bg-white rounded-xl shadow-sm p-5 border-l-4" style={{ borderLeftColor: BRAND_ACCENT }}>
                <p className="text-sm text-gray-700 leading-relaxed mb-2">「{t.quote}」</p>
                <p className="text-xs text-gray-500">— {t.author}</p>
              </div>
            ))}
          </div>
        )}

        {/* フォーム */}
        <div className="bg-white rounded-2xl shadow-sm p-6 sm:p-10">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                お名前 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                メールアドレス <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                maxLength={320}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">会社名</label>
              <input
                type="text"
                maxLength={200}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                視聴希望日時 <span className="text-red-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg text-white font-bold transition-all disabled:opacity-50"
              style={{ background: BRAND_ACCENT }}
            >
              {submitting ? '登録中...' : '無料で視聴予約する'}
            </button>
          </form>

          <p className="text-xs text-gray-400 mt-6 text-center">
            ※ 個人情報はSHO-SANのプライバシーポリシーに基づき適切に管理されます
          </p>
        </div>
      </div>
    </div>
  )
}
