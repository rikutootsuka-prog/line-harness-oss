import { Hono } from 'hono';
import type { Env } from '../index.js';

/**
 * Dashboard routes — aggregated KPI endpoints for the admin dashboard.
 *
 * Scope: read-only aggregation. All endpoints return shape:
 *   { success: true, data: ... }
 */
export const dashboard = new Hono<Env>();

/** Parse ?days=N, default 30, clamp [1, 365] */
function parseDays(c: { req: { query: (k: string) => string | undefined } }): number {
  const raw = Number(c.req.query('days') ?? 30);
  if (!Number.isFinite(raw)) return 30;
  return Math.max(1, Math.min(365, Math.floor(raw)));
}

/** ISO date string N days ago in JST */
function daysAgoIso(days: number): string {
  const now = new Date();
  now.setUTCDate(now.getUTCDate() - days);
  // Match DB style: '+9 hours' ISO (JST). We compare string-wise so ISO-8601 UTC also works for gt/lt.
  // Use UTC ISO for consistency since D1 stores JST text; string comparison still valid for relative ranges
  // as both use '%Y-%m-%dT%H:%M:%f'. We add '+09:00' offset manually.
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return jst.toISOString().replace('Z', '');
}

// ==========================================================================
// GET /api/dashboard/summary — main KPI bundle
// ==========================================================================
dashboard.get('/api/dashboard/summary', async (c) => {
  try {
    const days = parseDays(c);
    const sinceIso = daysAgoIso(days);
    const sincePrevIso = daysAgoIso(days * 2);

    // Aggregate in parallel — D1 allows concurrent prepare/execute in Workers
    const [
      friendsTotalRow,
      friendsBlockedRow,
      friendsNewRow,
      friendsNewPrevRow,
      scenarioStatusRows,
      broadcastsCountRow,
      messagesSentRow,
      messagesSentPrevRow,
      clicksRow,
      clicksPrevRow,
      trackedLinksCountRow,
      webinarCountRow,
      tagsCountRow,
      activeScenarioCountRow,
    ] = await Promise.all([
      c.env.DB.prepare(`SELECT COUNT(*) as n FROM friends`).first<{ n: number }>(),
      c.env.DB.prepare(`SELECT COUNT(*) as n FROM friends WHERE is_following = 0`).first<{ n: number }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) as n FROM friends WHERE created_at >= ?`
      ).bind(sinceIso).first<{ n: number }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) as n FROM friends WHERE created_at >= ? AND created_at < ?`
      ).bind(sincePrevIso, sinceIso).first<{ n: number }>(),
      c.env.DB.prepare(
        `SELECT status, COUNT(*) as n FROM friend_scenarios GROUP BY status`
      ).all<{ status: string; n: number }>(),
      c.env.DB.prepare(`SELECT COUNT(*) as n FROM broadcasts`).first<{ n: number }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) as n FROM messages_log WHERE direction = 'outgoing' AND created_at >= ?`
      ).bind(sinceIso).first<{ n: number }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) as n FROM messages_log WHERE direction = 'outgoing' AND created_at >= ? AND created_at < ?`
      ).bind(sincePrevIso, sinceIso).first<{ n: number }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) as n, COUNT(DISTINCT friend_id) as unique_clickers FROM link_clicks WHERE clicked_at >= ?`
      ).bind(sinceIso).first<{ n: number; unique_clickers: number }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) as n FROM link_clicks WHERE clicked_at >= ? AND clicked_at < ?`
      ).bind(sincePrevIso, sinceIso).first<{ n: number }>(),
      c.env.DB.prepare(`SELECT COUNT(*) as n FROM tracked_links`).first<{ n: number }>(),
      c.env.DB.prepare(`SELECT COUNT(*) as n FROM webinar_registrations`).first<{ n: number }>(),
      c.env.DB.prepare(`SELECT COUNT(*) as n FROM tags`).first<{ n: number }>(),
      c.env.DB.prepare(`SELECT COUNT(*) as n FROM scenarios WHERE is_active = 1`).first<{ n: number }>(),
    ]);

    const friendsTotal = friendsTotalRow?.n ?? 0;
    const friendsBlocked = friendsBlockedRow?.n ?? 0;
    const friendsNew = friendsNewRow?.n ?? 0;
    const friendsNewPrev = friendsNewPrevRow?.n ?? 0;
    const messagesSent = messagesSentRow?.n ?? 0;
    const messagesSentPrev = messagesSentPrevRow?.n ?? 0;
    const clicks = clicksRow?.n ?? 0;
    const clicksPrev = clicksPrevRow?.n ?? 0;
    const uniqueClickers = clicksRow?.unique_clickers ?? 0;

    // Scenario status aggregation
    const scenarioStatus = { active: 0, completed: 0, paused: 0, delivering: 0, processing: 0 };
    for (const row of scenarioStatusRows.results ?? []) {
      if (row.status in scenarioStatus) {
        (scenarioStatus as Record<string, number>)[row.status] = row.n;
      }
    }
    const scenarioTotal = Object.values(scenarioStatus).reduce((a, b) => a + b, 0);
    const scenarioCompletionRate = scenarioTotal > 0
      ? Math.round((scenarioStatus.completed / scenarioTotal) * 1000) / 10
      : 0;

    // Click rate = total clicks / messages_sent (last N days).
    // Fall back to unique_clickers-based rate if that's richer data later.
    const clickRate = messagesSent > 0
      ? Math.round((clicks / messagesSent) * 1000) / 10
      : 0;

    const blockRate = friendsTotal > 0
      ? Math.round((friendsBlocked / friendsTotal) * 1000) / 10
      : 0;

    // Deltas (percentage change vs previous period)
    const delta = (curr: number, prev: number): number | null => {
      if (prev === 0) return curr > 0 ? 100 : null;
      return Math.round(((curr - prev) / prev) * 1000) / 10;
    };

    return c.json({
      success: true,
      data: {
        windowDays: days,
        friends: {
          total: friendsTotal,
          blocked: friendsBlocked,
          blockRate,
          newInWindow: friendsNew,
          newDelta: delta(friendsNew, friendsNewPrev),
        },
        scenarios: {
          active: activeScenarioCountRow?.n ?? 0,
          participants: scenarioTotal,
          status: scenarioStatus,
          completionRate: scenarioCompletionRate,
        },
        messages: {
          sentInWindow: messagesSent,
          sentDelta: delta(messagesSent, messagesSentPrev),
        },
        clicks: {
          total: clicks,
          uniqueClickers,
          clickRate,
          clicksDelta: delta(clicks, clicksPrev),
        },
        resources: {
          broadcasts: broadcastsCountRow?.n ?? 0,
          trackedLinks: trackedLinksCountRow?.n ?? 0,
          webinarRegistrations: webinarCountRow?.n ?? 0,
          tags: tagsCountRow?.n ?? 0,
        },
      },
    });
  } catch (err) {
    console.error('GET /api/dashboard/summary error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// ==========================================================================
// GET /api/dashboard/friends-timeseries?days=30 — daily friend add counts
// ==========================================================================
dashboard.get('/api/dashboard/friends-timeseries', async (c) => {
  try {
    const days = parseDays(c);
    const sinceIso = daysAgoIso(days);

    // Group by date (JST). created_at is stored as JST ISO, so substr(,1,10) = date.
    const rows = await c.env.DB.prepare(
      `SELECT substr(created_at, 1, 10) as date, COUNT(*) as adds
       FROM friends
       WHERE created_at >= ?
       GROUP BY substr(created_at, 1, 10)
       ORDER BY date ASC`
    ).bind(sinceIso).all<{ date: string; adds: number }>();

    // Block events: use updated_at where is_following = 0 as proxy for block time.
    const blockedRows = await c.env.DB.prepare(
      `SELECT substr(updated_at, 1, 10) as date, COUNT(*) as blocks
       FROM friends
       WHERE is_following = 0 AND updated_at >= ?
       GROUP BY substr(updated_at, 1, 10)
       ORDER BY date ASC`
    ).bind(sinceIso).all<{ date: string; blocks: number }>();

    // Merge into a single series with 0-filling for missing dates
    const addMap = new Map<string, number>();
    for (const r of rows.results ?? []) addMap.set(r.date, r.adds);
    const blockMap = new Map<string, number>();
    for (const r of blockedRows.results ?? []) blockMap.set(r.date, r.blocks);

    const series: { date: string; adds: number; blocks: number; net: number }[] = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setUTCDate(d.getUTCDate() - i);
      const jst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
      const date = jst.toISOString().slice(0, 10);
      const adds = addMap.get(date) ?? 0;
      const blocks = blockMap.get(date) ?? 0;
      series.push({ date, adds, blocks, net: adds - blocks });
    }

    return c.json({ success: true, data: series });
  } catch (err) {
    console.error('GET /api/dashboard/friends-timeseries error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// ==========================================================================
// GET /api/dashboard/clicks-top?limit=10&days=30 — top clicked links
// ==========================================================================
dashboard.get('/api/dashboard/clicks-top', async (c) => {
  try {
    const days = parseDays(c);
    const sinceIso = daysAgoIso(days);
    const limit = Math.max(1, Math.min(50, Number(c.req.query('limit') ?? 10)));

    const rows = await c.env.DB.prepare(
      `SELECT tl.id, tl.name, tl.original_url, COUNT(lc.id) as clicks,
              COUNT(DISTINCT lc.friend_id) as unique_clickers
       FROM tracked_links tl
       LEFT JOIN link_clicks lc ON lc.tracked_link_id = tl.id AND lc.clicked_at >= ?
       GROUP BY tl.id
       HAVING clicks > 0
       ORDER BY clicks DESC
       LIMIT ?`
    ).bind(sinceIso, limit).all<{
      id: string;
      name: string;
      original_url: string;
      clicks: number;
      unique_clickers: number;
    }>();

    return c.json({
      success: true,
      data: (rows.results ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        originalUrl: r.original_url,
        clicks: r.clicks,
        uniqueClickers: r.unique_clickers,
      })),
    });
  } catch (err) {
    console.error('GET /api/dashboard/clicks-top error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// ==========================================================================
// GET /api/dashboard/scenario-progress — per-scenario funnel
// ==========================================================================
dashboard.get('/api/dashboard/scenario-progress', async (c) => {
  try {
    const scenarios = await c.env.DB.prepare(
      `SELECT id, name, is_active FROM scenarios ORDER BY created_at DESC`
    ).all<{ id: string; name: string; is_active: number }>();

    const progress = await Promise.all(
      (scenarios.results ?? []).map(async (s) => {
        const [byStatus, byStep, steps] = await Promise.all([
          c.env.DB.prepare(
            `SELECT status, COUNT(*) as n FROM friend_scenarios WHERE scenario_id = ? GROUP BY status`
          ).bind(s.id).all<{ status: string; n: number }>(),
          c.env.DB.prepare(
            `SELECT current_step_order as step, COUNT(*) as n FROM friend_scenarios
             WHERE scenario_id = ? AND status = 'active' GROUP BY current_step_order ORDER BY step ASC`
          ).bind(s.id).all<{ step: number; n: number }>(),
          c.env.DB.prepare(
            `SELECT COUNT(*) as n FROM scenario_steps WHERE scenario_id = ?`
          ).bind(s.id).first<{ n: number }>(),
        ]);

        const statusMap: Record<string, number> = {
          active: 0, completed: 0, paused: 0, delivering: 0, processing: 0,
        };
        for (const row of byStatus.results ?? []) {
          statusMap[row.status] = row.n;
        }
        const total = Object.values(statusMap).reduce((a, b) => a + b, 0);
        const completionRate = total > 0
          ? Math.round((statusMap.completed / total) * 1000) / 10
          : 0;

        return {
          id: s.id,
          name: s.name,
          isActive: Boolean(s.is_active),
          stepCount: steps?.n ?? 0,
          totalParticipants: total,
          status: statusMap,
          completionRate,
          activeByStep: (byStep.results ?? []).map((r) => ({ step: r.step, count: r.n })),
        };
      })
    );

    return c.json({ success: true, data: progress });
  } catch (err) {
    console.error('GET /api/dashboard/scenario-progress error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// ==========================================================================
// GET /api/dashboard/ref-sources?days=30 — traffic source breakdown
// ==========================================================================
dashboard.get('/api/dashboard/ref-sources', async (c) => {
  try {
    const days = parseDays(c);
    const sinceIso = daysAgoIso(days);

    // Group by ref_code (stored on friends row when added via tracked link).
    const rows = await c.env.DB.prepare(
      `SELECT COALESCE(NULLIF(ref_code, ''), '(direct)') as ref, COUNT(*) as friends
       FROM friends
       WHERE created_at >= ?
       GROUP BY COALESCE(NULLIF(ref_code, ''), '(direct)')
       ORDER BY friends DESC
       LIMIT 20`
    ).bind(sinceIso).all<{ ref: string; friends: number }>();

    const total = (rows.results ?? []).reduce((sum, r) => sum + r.friends, 0);

    return c.json({
      success: true,
      data: (rows.results ?? []).map((r) => ({
        ref: r.ref,
        friends: r.friends,
        share: total > 0 ? Math.round((r.friends / total) * 1000) / 10 : 0,
      })),
    });
  } catch (err) {
    console.error('GET /api/dashboard/ref-sources error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});
