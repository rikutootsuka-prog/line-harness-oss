'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import type {
  DashboardSummary,
  DashboardTimeseriesPoint,
  DashboardTopClick,
  DashboardScenarioProgress,
  DashboardRefSource,
} from '@/lib/api'
import { useAccount } from '@/contexts/account-context'

type WindowDays = 7 | 30 | 90

export default function DashboardPage() {
  const { selectedAccount } = useAccount()
  const [windowDays, setWindowDays] = useState<WindowDays>(30)
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [series, setSeries] = useState<DashboardTimeseriesPoint[]>([])
  const [topClicks, setTopClicks] = useState<DashboardTopClick[]>([])
  const [scenarioProgress, setScenarioProgress] = useState<DashboardScenarioProgress[]>([])
  const [refSources, setRefSources] = useState<DashboardRefSource[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const [sum, ts, tc, sp, rs] = await Promise.allSettled([
          api.dashboard.summary(windowDays),
          api.dashboard.friendsTimeseries(windowDays),
          api.dashboard.clicksTop({ days: windowDays, limit: 5 }),
          api.dashboard.scenarioProgress(),
          api.dashboard.refSources(windowDays),
        ])

        if (sum.status === 'fulfilled' && sum.value.success) setSummary(sum.value.data)
        if (ts.status === 'fulfilled' && ts.value.success) setSeries(ts.value.data)
        if (tc.status === 'fulfilled' && tc.value.success) setTopClicks(tc.value.data)
        if (sp.status === 'fulfilled' && sp.value.success) setScenarioProgress(sp.value.data)
        if (rs.status === 'fulfilled' && rs.value.success) setRefSources(rs.value.data)
      } catch {
        setError('ダッシュボードデータの取得に失敗しました')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [windowDays])

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">ダッシュボード</h1>
          <p className="text-sm text-gray-500 mt-1">
            {selectedAccount
              ? `${selectedAccount.displayName || selectedAccount.name} の運用状況`
              : 'LINE公式アカウント CRM 運用状況'}
          </p>
        </div>
        <WindowSwitcher value={windowDays} onChange={setWindowDays} />
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Main KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <MetricCard
          title="友だち数"
          value={summary?.friends.total ?? null}
          subLabel={
            summary
              ? `新規 ${summary.friends.newInWindow} / ブロック率 ${summary.friends.blockRate}%`
              : undefined
          }
          delta={summary?.friends.newDelta ?? null}
          deltaLabel="新規 前期比"
          loading={loading}
          accent="#06C755"
          href="/friends"
        />
        <MetricCard
          title="シナリオ完了率"
          value={summary?.scenarios.completionRate ?? null}
          unit="%"
          subLabel={
            summary
              ? `参加者 ${summary.scenarios.participants} / 完了 ${summary.scenarios.status.completed}`
              : undefined
          }
          loading={loading}
          accent="#3B82F6"
          href="/scenarios"
        />
        <MetricCard
          title="総クリック数"
          value={summary?.clicks.total ?? null}
          subLabel={
            summary
              ? `クリック/配信 ${summary.clicks.clickRate}%（延べ）`
              : undefined
          }
          delta={summary?.clicks.clicksDelta ?? null}
          deltaLabel="前期比"
          loading={loading}
          accent="#8B5CF6"
        />
        <MetricCard
          title="配信数"
          value={summary?.messages.sentInWindow ?? null}
          subLabel={`直近${windowDays}日`}
          delta={summary?.messages.sentDelta ?? null}
          deltaLabel="前期比"
          loading={loading}
          accent="#F59E0B"
          href="/broadcasts"
        />
      </div>

      {/* Row 2: Timeseries + Scenario Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
        <div className="lg:col-span-2">
          <ChartCard title="友だち推移" subtitle={`直近${windowDays}日の追加・ブロック数`}>
            <FriendsTimeseriesChart data={series} loading={loading} />
          </ChartCard>
        </div>
        <div>
          <ChartCard title="シナリオ進捗" subtitle="アクティブシナリオの参加状況">
            <ScenarioProgressList data={scenarioProgress} loading={loading} />
          </ChartCard>
        </div>
      </div>

      {/* Row 3: Top Clicks + Ref Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
        <ChartCard title="クリックTOP5" subtitle={`直近${windowDays}日の追跡URL別`}>
          <TopClicksList data={topClicks} loading={loading} />
        </ChartCard>
        <ChartCard title="流入経路" subtitle={`直近${windowDays}日の ref_code 別友だち追加`}>
          <RefSourcesList data={refSources} loading={loading} />
        </ChartCard>
      </div>

      {/* Resources mini */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat label="追跡URL" value={summary?.resources.trackedLinks ?? null} href="/friends" />
        <MiniStat label="ウェビナー登録" value={summary?.resources.webinarRegistrations ?? null} />
        <MiniStat label="タグ" value={summary?.resources.tags ?? null} href="/friends" />
        <MiniStat label="アクティブシナリオ" value={summary?.scenarios.active ?? null} href="/scenarios" />
      </div>
    </div>
  )
}

// ============================================================================
// Sub components
// ============================================================================

function WindowSwitcher({ value, onChange }: { value: WindowDays; onChange: (v: WindowDays) => void }) {
  const options: WindowDays[] = [7, 30, 90]
  return (
    <div className="inline-flex rounded-md border border-gray-200 bg-white overflow-hidden">
      {options.map((opt, idx) => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          className={`px-3 py-1.5 text-sm font-medium transition-colors ${
            value === opt ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-50'
          } ${idx > 0 ? 'border-l border-gray-200' : ''}`}
        >
          {opt}日
        </button>
      ))}
    </div>
  )
}

type MetricCardProps = {
  title: string
  value: number | null
  unit?: string
  subLabel?: string
  delta?: number | null
  deltaLabel?: string
  loading: boolean
  accent: string
  href?: string
}

function MetricCard({ title, value, unit, subLabel, delta, deltaLabel, loading, accent, href }: MetricCardProps) {
  const body = (
    <div className="block bg-white rounded-lg shadow-sm border border-gray-200 p-5 h-full">
      <div className="flex items-start justify-between mb-2">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
      </div>
      {loading ? (
        <div className="h-9 w-24 bg-gray-100 rounded animate-pulse" />
      ) : (
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-bold text-gray-900">
            {value !== null ? value.toLocaleString('ja-JP') : '-'}
          </span>
          {unit && <span className="text-base text-gray-500">{unit}</span>}
        </div>
      )}
      <div className="mt-2 flex items-center gap-2 text-xs">
        {subLabel && <span className="text-gray-500">{subLabel}</span>}
        {delta !== undefined && delta !== null && <DeltaBadge value={delta} label={deltaLabel} />}
      </div>
    </div>
  )
  return href ? <Link href={href} className="block hover:opacity-90 transition-opacity">{body}</Link> : body
}

function DeltaBadge({ value, label }: { value: number; label?: string }) {
  const positive = value >= 0
  const color = value === 0 ? 'text-gray-500 bg-gray-100' : positive ? 'text-emerald-700 bg-emerald-50' : 'text-red-700 bg-red-50'
  const sign = value > 0 ? '+' : ''
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${color}`}>
      {sign}{value}%
      {label && <span className="text-gray-400 font-normal">{label}</span>}
    </span>
  )
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
        {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

function FriendsTimeseriesChart({ data, loading }: { data: DashboardTimeseriesPoint[]; loading: boolean }) {
  if (loading) return <div className="h-56 bg-gray-50 rounded animate-pulse" />
  if (data.length === 0) return <EmptyState text="データがありません" />

  const maxAdds = Math.max(...data.map(d => d.adds), 1)
  const maxBlocks = Math.max(...data.map(d => d.blocks), 1)
  const max = Math.max(maxAdds, maxBlocks)

  return (
    <div>
      <div className="flex items-end gap-0.5 h-48 pb-4">
        {data.map((d, i) => (
          <div key={d.date} className="flex-1 min-w-0 flex flex-col items-center justify-end gap-0.5 group relative">
            <div className="w-full flex flex-col items-stretch justify-end h-full">
              {d.adds > 0 && (
                <div
                  className="w-full bg-green-500 rounded-t-sm transition-all group-hover:bg-green-600"
                  style={{ height: `${(d.adds / max) * 100}%`, minHeight: '2px' }}
                />
              )}
              {d.blocks > 0 && (
                <div
                  className="w-full bg-red-300 transition-all group-hover:bg-red-400"
                  style={{ height: `${(d.blocks / max) * 100}%`, minHeight: '2px' }}
                />
              )}
            </div>
            {/* Tooltip */}
            <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs rounded px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
              {d.date.slice(5)}<br />追加 {d.adds} / ブロック {d.blocks}
            </div>
            {/* X-axis label */}
            {i % Math.max(1, Math.floor(data.length / 6)) === 0 && (
              <div className="text-[10px] text-gray-400 absolute -bottom-4">{d.date.slice(5)}</div>
            )}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-4 mt-4 text-xs text-gray-500">
        <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 bg-green-500 rounded-sm" />追加</div>
        <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 bg-red-300 rounded-sm" />ブロック</div>
      </div>
    </div>
  )
}

function ScenarioProgressList({ data, loading }: { data: DashboardScenarioProgress[]; loading: boolean }) {
  if (loading) return <div className="h-48 bg-gray-50 rounded animate-pulse" />
  if (data.length === 0) return <EmptyState text="シナリオがありません" />

  return (
    <div className="space-y-3">
      {data.slice(0, 4).map((s) => (
        <Link href={`/scenarios/detail?id=${s.id}`} key={s.id} className="block group">
          <div className="flex items-center justify-between mb-1">
            <div className="min-w-0 flex-1 pr-2">
              <p className="text-sm font-medium text-gray-900 truncate group-hover:text-indigo-600 transition-colors">
                {s.name}
                {!s.isActive && <span className="ml-1 text-xs text-gray-400">(停止中)</span>}
              </p>
            </div>
            <span className="text-xs font-semibold text-gray-700">{s.completionRate}%</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all"
              style={{ width: `${Math.min(100, s.completionRate)}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-1">
            参加 {s.totalParticipants} / 完了 {s.status.completed} / 進行中 {s.status.active}
          </p>
        </Link>
      ))}
    </div>
  )
}

function TopClicksList({ data, loading }: { data: DashboardTopClick[]; loading: boolean }) {
  if (loading) return <div className="h-48 bg-gray-50 rounded animate-pulse" />
  if (data.length === 0) return <EmptyState text="クリックデータがありません" />

  const max = Math.max(...data.map(d => d.clicks), 1)

  return (
    <div className="space-y-2">
      {data.map((c, i) => (
        <div key={c.id} className="flex items-center gap-2 py-1.5">
          <span className="text-xs text-gray-400 font-mono w-4 text-center shrink-0">{i + 1}</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{c.name}</p>
            <div className="w-full bg-gray-100 rounded-full h-1 mt-1 overflow-hidden">
              <div className="h-full bg-purple-500" style={{ width: `${(c.clicks / max) * 100}%` }} />
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-sm font-semibold text-gray-900">{c.clicks}</p>
            <p className="text-[10px] text-gray-400">uq {c.uniqueClickers}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function RefSourcesList({ data, loading }: { data: DashboardRefSource[]; loading: boolean }) {
  if (loading) return <div className="h-48 bg-gray-50 rounded animate-pulse" />
  if (data.length === 0) return <EmptyState text="流入データがありません" />

  return (
    <div className="space-y-2">
      {data.slice(0, 6).map((r) => (
        <div key={r.ref} className="flex items-center gap-2 py-1.5">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{r.ref}</p>
            <div className="w-full bg-gray-100 rounded-full h-1 mt-1 overflow-hidden">
              <div className="h-full bg-emerald-500" style={{ width: `${r.share}%` }} />
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-sm font-semibold text-gray-900">{r.friends}人</p>
            <p className="text-[10px] text-gray-400">{r.share}%</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function MiniStat({ label, value, href }: { label: string; value: number | null; href?: string }) {
  const body = (
    <div className="bg-white rounded-lg border border-gray-200 p-3 hover:border-indigo-300 transition-colors">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-lg font-semibold text-gray-900">
        {value !== null ? value.toLocaleString('ja-JP') : '-'}
      </p>
    </div>
  )
  return href ? <Link href={href}>{body}</Link> : body
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="h-32 flex items-center justify-center text-sm text-gray-400">
      {text}
    </div>
  )
}
