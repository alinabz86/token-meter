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
