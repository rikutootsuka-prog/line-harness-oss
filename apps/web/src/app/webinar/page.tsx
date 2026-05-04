'use client'

import { useState, useEffect, useCallback } from 'react'
import { api } from '@/lib/api'
import Header from '@/components/layout/header'

interface ConfigEntry {
  key: string
  value: string
  updated_at: string
}

interface Registration {
  id: string
  name: string
  email: string
  company: string | null
  scheduled_at: string
  status: string
  ref: string | null
  created_at: string
}

interface Stats {
  totalRegistrations: number
  watched: number
  noShow: number
  cancelled: number
  watchRate: number
  surveyResponseRate: number
  avgInterestLevel: number | null
  ctaClickBreakdown: { main: number; sub: number; none: number }
  registrationsLast30d: number
  watchedLast30d: number
}

type Tab = 'overview' | 'config' | 'registrations'

export default function WebinarAdminPage() {
  const [tab, setTab] = useState<Tab>('overview')
  const [stats, setStats] = useState<Stats | null>(null)
  const [config, setConfig] = useState<ConfigEntry[]>([])
  const [configEdits, setConfigEdits] = useState<Record<string, string>>({})
  const [registrations, setRegistrations] = useState<Registration[]>([])
  const [loading, setLoading] = useState(false)
  const [savingConfig, setSavingConfig] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [statsRes, configRes, regRes] = await Promise.all([
        api.webinar.getStats(),
        api.webinar.getConfig(),
        api.webinar.getRegistrations({ limit: 200 }),
      ])
      if (statsRes.success) setStats(statsRes.data)
      if (configRes.success) setConfig(configRes.data)
      if (regRes.success) setRegistrations(regRes.data)
    } catch (e) {
      console.error('webinar load error', e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const saveConfig = async () => {
    if (Object.keys(configEdits).length === 0) return
    setSavingConfig(true)
    try {
      await api.webinar.updateConfig(configEdits)
      setConfigEdits({})
      await loadAll()
    } finally {
      setSavingConfig(false)
    }
  }

  return (
    <div className="space-y-6">
      <Header title="ウェビナー" description="エバーグリーンウェビナーの設定・登録者管理" />

      <div className="border-b border-gray-200">
        <nav className="flex gap-6">
          {[
            { id: 'overview', label: '概要' },
            { id: 'config', label: '設定' },
            { id: 'registrations', label: `登録者 (${registrations.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as Tab)}
              className={`py-3 border-b-2 text-sm font-medium ${
                tab === t.id ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {loading && <p className="text-sm text-gray-500">読み込み中...</p>}

      {!loading && tab === 'overview' && stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi label="総登録数" value={stats.totalRegistrations} />
          <Kpi label="視聴完了" value={stats.watched} />
          <Kpi label="視聴率" value={`${(stats.watchRate * 100).toFixed(1)}%`} />
          <Kpi label="平均興味度" value={stats.avgInterestLevel !== null ? stats.avgInterestLevel.toFixed(2) : '-'} />
          <Kpi label="直近30日 登録" value={stats.registrationsLast30d} />
          <Kpi label="直近30日 視聴" value={stats.watchedLast30d} />
          <Kpi label="メインCTAクリック" value={stats.ctaClickBreakdown.main} />
          <Kpi label="サブCTAクリック" value={stats.ctaClickBreakdown.sub} />
        </div>
      )}

      {!loading && tab === 'config' && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <p className="text-sm text-gray-600 mb-6">
            動画URL・タイトル・CTA文言などをここで設定します。空文字でも動作しますが、本番運用前に必ず設定してください。
          </p>
          <div className="space-y-4">
            {config.map((entry) => (
              <div key={entry.key}>
                <label className="block text-xs font-medium text-gray-500 mb-1">{entry.key}</label>
                <input
                  type="text"
                  defaultValue={entry.value}
                  onChange={(e) => setConfigEdits((prev) => ({ ...prev, [entry.key]: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            ))}
          </div>
          <button
            onClick={saveConfig}
            disabled={savingConfig || Object.keys(configEdits).length === 0}
            className="mt-6 px-4 py-2 bg-blue-600 text-white rounded text-sm font-medium disabled:opacity-50"
          >
            {savingConfig ? '保存中...' : `保存 (${Object.keys(configEdits).length} 件変更)`}
          </button>
        </div>
      )}

      {!loading && tab === 'registrations' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-gray-700">登録日時</th>
                <th className="px-3 py-2 text-left font-medium text-gray-700">名前</th>
                <th className="px-3 py-2 text-left font-medium text-gray-700">会社</th>
                <th className="px-3 py-2 text-left font-medium text-gray-700">予約日時</th>
                <th className="px-3 py-2 text-left font-medium text-gray-700">ステータス</th>
                <th className="px-3 py-2 text-left font-medium text-gray-700">ref</th>
              </tr>
            </thead>
            <tbody>
              {registrations.map((r) => (
                <tr key={r.id} className="border-t border-gray-100">
                  <td className="px-3 py-2 text-xs text-gray-500">{r.created_at?.slice(0, 16).replace('T', ' ')}</td>
                  <td className="px-3 py-2">{r.name}</td>
                  <td className="px-3 py-2 text-gray-600">{r.company || '-'}</td>
                  <td className="px-3 py-2 text-xs">{r.scheduled_at?.slice(0, 16).replace('T', ' ')}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-3 py-2 text-xs text-gray-500">{r.ref || '-'}</td>
                </tr>
              ))}
              {registrations.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-gray-400 text-sm">
                    まだ登録者がいません
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    registered: { label: '登録済', className: 'bg-blue-100 text-blue-700' },
    watched: { label: '視聴完了', className: 'bg-green-100 text-green-700' },
    no_show: { label: '未視聴', className: 'bg-yellow-100 text-yellow-700' },
    cancelled: { label: 'キャンセル', className: 'bg-gray-100 text-gray-600' },
  }
  const cfg = map[status] || { label: status, className: 'bg-gray-100 text-gray-600' }
  return <span className={`inline-block px-2 py-0.5 rounded text-xs ${cfg.className}`}>{cfg.label}</span>
}
