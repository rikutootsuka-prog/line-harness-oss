'use client'

import { useState, useEffect } from 'react'

interface PublicConfig {
  mainCtaLabel: string
  mainCtaUrl: string
  subCtaLabel: string
  subCtaUrl: string
}

const BRAND_PRIMARY = '#0A2949'
const BRAND_ACCENT = '#E87A1E'

export default function SurveyPage() {
  const [id, setId] = useState<string | null>(null)
  const [config, setConfig] = useState<PublicConfig | null>(null)
  const [interestLevel, setInterestLevel] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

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
  }, [])

  const submitSurvey = async (cta: 'main' | 'sub' | 'none') => {
    if (!id) return
    setSubmitting(true)
    try {
      await fetch('/api/webinar/public/survey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationId: id,
          interestLevel,
          comment,
          ctaClicked: cta,
        }),
      })
      setSubmitted(true)
    } catch {
      setSubmitted(true)
    } finally {
      setSubmitting(false)
    }
  }

  const handleMainCta = async () => {
    await submitSurvey('main')
    if (config?.mainCtaUrl) window.location.href = config.mainCtaUrl
  }
  const handleSubCta = async () => {
    await submitSurvey('sub')
    if (config?.subCtaUrl) window.location.href = config.subCtaUrl
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8" style={{ background: '#f5f7fa' }}>
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm p-6 sm:p-10">
        <h1 className="text-2xl font-bold mb-2" style={{ color: BRAND_PRIMARY }}>
          ご視聴ありがとうございました
        </h1>
        <p className="text-sm text-gray-600 mb-8">
          1分のアンケートにご協力ください。
        </p>

        {!submitted ? (
          <>
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                内容にどれくらい興味を持ちましたか？
              </label>
              <div className="flex gap-2 justify-between">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setInterestLevel(n)}
                    className={`flex-1 py-3 rounded-lg border font-bold transition-all ${
                      interestLevel === n
                        ? 'text-white border-transparent'
                        : 'bg-white border-gray-300 text-gray-700'
                    }`}
                    style={interestLevel === n ? { background: BRAND_ACCENT } : {}}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-xs text-gray-400 mt-2">
                <span>低い</span>
                <span>高い</span>
              </div>
            </div>

            <div className="mb-8">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ご質問・ご感想（任意）
              </label>
              <textarea
                rows={3}
                maxLength={2000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div className="space-y-3">
              <button
                onClick={handleMainCta}
                disabled={submitting}
                className="w-full py-4 rounded-lg text-white font-bold disabled:opacity-50"
                style={{ background: BRAND_ACCENT }}
              >
                {config?.mainCtaLabel || '30分の無料AI活用相談を予約する'}
              </button>
              <button
                onClick={handleSubCta}
                disabled={submitting}
                className="w-full py-4 rounded-lg font-medium border disabled:opacity-50"
                style={{ borderColor: BRAND_PRIMARY, color: BRAND_PRIMARY }}
              >
                {config?.subCtaLabel || 'BAA詳細資料をダウンロード'}
              </button>
              <button
                onClick={() => submitSurvey('none')}
                disabled={submitting}
                className="w-full py-3 text-sm text-gray-500 hover:text-gray-700"
              >
                今は決められない
              </button>
            </div>
          </>
        ) : (
          <div className="text-center py-8">
            <div className="text-4xl mb-4">✓</div>
            <p className="text-base font-bold mb-2">ご回答ありがとうございました</p>
            <p className="text-sm text-gray-600">後ほど担当者よりご連絡いたします。</p>
          </div>
        )}
      </div>
    </div>
  )
}
