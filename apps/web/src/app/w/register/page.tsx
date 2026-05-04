'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface PublicConfig {
  title: string
  description: string
  ogImageUrl: string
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
    const d = new Date(Date.now() + 60 * 60 * 1000) // デフォルト: 1時間後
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

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8" style={{ background: '#f5f7fa' }}>
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm p-6 sm:p-10">
        <h1 className="text-2xl sm:text-3xl font-bold mb-2" style={{ color: BRAND_PRIMARY }}>
          {config?.title || 'エバーグリーンウェビナー'}
        </h1>
        <p className="text-sm text-gray-600 mb-8 leading-relaxed">
          {config?.description || '工務店経営者向けのClaude活用セミナー（無料・30分）'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">お名前 <span className="text-red-500">*</span></label>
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
            <label className="block text-sm font-medium text-gray-700 mb-1">メールアドレス <span className="text-red-500">*</span></label>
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
            <label className="block text-sm font-medium text-gray-700 mb-1">視聴希望日時 <span className="text-red-500">*</span></label>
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
  )
}
