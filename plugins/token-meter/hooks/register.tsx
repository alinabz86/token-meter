import { atom, read, update } from 'claude-code'
import type { Register, SessionRateLimit, SessionContextUsage, SessionCost } from 'claude-code'

import type { Snapshot } from '../types'

const snap = atom({ plugin: 'token-meter', key: 'snap' } as const, null)
const now = atom({ plugin: 'token-meter', key: 'now' } as const, 0)

const LABEL: Record<string, string> = { five_hour: '5h', seven_day: '7d', spend_limit: 'gasto' }

function toSnap(u: { rateLimits: SessionRateLimit[]; context: SessionContextUsage; cost?: SessionCost }): Snapshot {
  return {
    limits: u.rateLimits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt })),
    contextPercent: u.context.percent,
    contextTokens: u.context.tokens,
    usd: u.cost?.usd,
  }
}

function countdown(resetsAt: string | undefined, t: number): string {
  if (!resetsAt) return ''
  const ms = Date.parse(resetsAt) - t
  if (!Number.isFinite(ms)) return ''
  if (ms <= 0) return 'renovado'
  const m = Math.floor(ms / 60000)
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  const mm = m % 60
  if (d > 0) return `${d}d${h}h`
  if (h > 0) return `${h}h${String(mm).padStart(2, '0')}m`
  return `${mm}m`
}

function fmtTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : String(n)
}

function color(p: number): string {
  return p >= 90 ? 'red' : p >= 70 ? 'yellow' : 'green'
}

function line(s: Snapshot, t: number): string {
  const parts = s.limits.map(l => {
    const c = l.resetsAt ? ` ↻${countdown(l.resetsAt, t)}` : ''
    return `${LABEL[l.kind] ?? l.kind} ${Math.round(l.percentUsed)}%${c}`
  })
  if (s.contextPercent !== undefined) parts.push(`ctx ${Math.round(s.contextPercent)}%`)
  if (s.usd !== undefined) parts.push(`$${s.usd.toFixed(2)}`)
  return parts.length ? `⏱ ${parts.join(' · ')}` : '⏱ aguardando 1ª resposta'
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await $.command.register({
      name: 'token-meter',
      description: 'Mostra o uso dos limites, quando renovam, o contexto e o custo',
    })
    const u = await $.session.usage()
    let last = toSnap(u)
    await update($, snap, () => last)
    await update($, now, () => Date.now())
    $.ui.status(line(last, Date.now()))
    // atualiza a contagem regressiva a cada 30s
    $.clock.every(30_000, () => {
      void update($, now, () => Date.now())
      void read($, snap).then(v => {
        if (v) last = v
        $.ui.status(line(last, Date.now()))
      })
    })
    return result
  })

  on('command.run', { command: 'token-meter' }, async $ => {
    const s = toSnap(await $.session.usage())
    await update($, snap, () => s)
    const t = Date.now()
    $.ui.status(line(s, t))
    const lines: string[] = []
    for (const l of s.limits) {
      const nome = l.kind === 'five_hour' ? 'Limite de 5h' : l.kind === 'seven_day' ? 'Limite de 7 dias' : `Limite ${LABEL[l.kind] ?? l.kind}`
      const quando = l.resetsAt
        ? ` · renova em ${countdown(l.resetsAt, t)} (${new Date(l.resetsAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })})`
        : ''
      lines.push(`${nome}: ${l.percentUsed}% usado${quando}`)
    }
    if (!s.limits.length) lines.push('Limites: sem leitura ainda (aparecem depois da 1ª resposta, só em assinaturas)')
    if (s.contextPercent !== undefined) {
      lines.push(`Contexto: ${s.contextPercent}%${s.contextTokens !== undefined ? ` (${fmtTokens(s.contextTokens)} tokens)` : ''}`)
    }
    if (s.usd !== undefined) lines.push(`Custo estimado da sessão: $${s.usd.toFixed(2)}`)
    return { text: lines.join('\n') }
  })

  on('session.measure', async ($, e, next) => {
    const v = toSnap(e)
    await update($, snap, () => v)
    $.ui.status(line(v, Date.now()))
    await update($, now, () => Date.now())
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const s = await read($, snap)
    if (e.props.hasSurvey || s === null) return next(e)
    const t = (await read($, now)) || Date.now()
    const { Box, Text } = $.ui.resolve(e)

    const parts = s.limits.map(l => (
      <Text key={l.kind}>
        <Text dimColor>{LABEL[l.kind] ?? l.kind} </Text>
        <Text color={color(l.percentUsed)}>{Math.round(l.percentUsed)}%</Text>
        {l.resetsAt ? <Text dimColor> ↻{countdown(l.resetsAt, t)}</Text> : null}
        <Text dimColor>  </Text>
      </Text>
    ))

    return (
      <Box>
        <Text dimColor>⏱ </Text>
        {parts.length ? parts : <Text dimColor>limites: aguardando 1ª resposta  </Text>}
        {s.contextPercent !== undefined ? (
          <Text>
            <Text dimColor>ctx </Text>
            <Text color={color(s.contextPercent)}>{Math.round(s.contextPercent)}%</Text>
            {s.contextTokens !== undefined ? <Text dimColor> ({fmtTokens(s.contextTokens)})</Text> : null}
            <Text dimColor>  </Text>
          </Text>
        ) : null}
        {s.usd !== undefined ? <Text dimColor>${s.usd.toFixed(2)}</Text> : null}
      </Box>
    )
  })
}
