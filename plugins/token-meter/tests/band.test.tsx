import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'token-meter',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false },
} as const

test('mostra limites, renovação e contexto', async ($, on) => {
  on('session.measure', (_, e) => ({ changed: e.changed }))
  const reset = new Date(Date.now() + (2 * 60 + 15) * 60000 + 30000).toISOString()
  await $.session.measure({
    context: { window: 200000, tokens: 45000, percent: 22.5 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 73.4, resetsAt: reset }],
    cost: { usd: 1.234 },
    changed: ['context', 'rateLimits', 'cost'],
  })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /^5h/ }))?.text).toBe('5h 73% ↻2h15m  ')
    expect((await ui.find({ type: 'Text', text: /^ctx/ }))?.text).toBe('ctx 23% (45.0k)  ')
    expect((await ui.find({ type: 'Text', text: /\$1\.23/ }))?.text).toBe('$1.23')
    await ui.unmount()
  }
})

test('o comando /token-meter descreve o uso', async ($, on) => {
  const reset = new Date(Date.now() + 90 * 60000 + 30000).toISOString()
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 200000, tokens: 12000, percent: 6 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 40, resetsAt: reset }],
      cost: { usd: 0.5 },
    },
  }))
  const r = await $.command.run({ command: 'token-meter', args: '' })
  expect(r.text).toContain('Limite de 5h: 40% usado · renova em 1h30m')
  expect(r.text).toContain('Contexto: 6% (12.0k tokens)')
  expect(r.text).toContain('$0.50')
})

test('a barra de status recebe a linha resumida', async ($, on) => {
  const seen: unknown[] = []
  on('ui.status', (_, e) => {
    seen.push(e)
    return { value: undefined }
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))
  await $.session.measure({
    context: { window: 200000, tokens: 22000, percent: 11 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 0 }],
    cost: { usd: 2.21 },
    changed: ['context', 'rateLimits', 'cost'],
  })
  expect(JSON.stringify(seen)).toContain('⏱ 5h 0% · ctx 11% · $2.21')
})
