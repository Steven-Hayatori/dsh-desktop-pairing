window.__ModuleLoader__.load({
  id: '@local/dsh-desktop-pairing',
  factory(require) {
    const { createElement: h, useEffect, useState, useRef } = require('react')
    const en = {
      title: 'Remote pairing',
      hint: 'On the other computer, open the DSH login page through the SSH tunnel and request pairing. This list refreshes automatically.',
      empty: 'No pending requests.',
      loading: 'Checking requests…',
      error: 'Cannot read requests. Retrying automatically.',
      warning:
        'Approval gives this browser full owner access, including files and commands. Only approve if the code matches your other screen.',
      allow: 'Review',
      confirm: 'Codes match · Grant full access',
      cancel: 'Cancel',
      deny: 'Deny',
      source: 'Source',
      unknown: 'Unknown',
      approved: 'Approved. Check the other browser.',
      denied: 'Denied.',
      unavailable: 'Request no longer available.',
      failed: 'Decision not confirmed. Check both screens before retrying.',
      busy: 'Submitting…',
    }
    const zh = {
      title: '远程配对',
      hint: '在另一台电脑通过 SSH 隧道打开 DSH 登录页，点击「申请配对」。此列表会自动刷新。',
      empty: '暂无配对申请。',
      loading: '正在读取申请…',
      error: '无法读取配对申请，正在自动重试。',
      warning:
        '批准后，对方浏览器将获得完整权限，包括读写文件和执行命令。请核对两台电脑显示的配对码。',
      allow: '核对配对码',
      confirm: '配对码一致，授权完整访问',
      cancel: '取消',
      deny: '拒绝',
      source: '来源',
      unknown: '未知',
      approved: '已批准，请查看另一台电脑的浏览器。',
      denied: '已拒绝。',
      unavailable: '申请已失效或已处理。',
      failed: '未确认处理结果，请先检查两端状态。',
      busy: '正在提交…',
    }
    return {
      inject: ['slots', 'locale', 'remote'],
      apply(ctx) {
        if (!('dshDesktop' in globalThis)) return
        ctx.effect(() => ctx.locale.register('localPairing', { en, zh }), 'pairing translations')
        const t = ctx.locale.bind('localPairing')
        ctx.inject(['remote.remoteConnection'], (scope) => {
          const api = scope.remote.remoteConnection
          function Panel() {
            const [rows, setRows] = useState(null),
              [review, setReview] = useState(null)
            const [notice, setNotice] = useState(''),
              [busy, setBusy] = useState(false)
            const active = useRef(null)
            useEffect(() => {
              const controller = new AbortController(),
                signal = controller.signal
              let timer,
                version = 0,
                sending = false
              async function load() {
                const current = ++version
                let delay = 3000
                try {
                  const r = await api.pairingRequests(signal)
                  if (signal.aborted || current !== version) return
                  if (!r.ok) throw Error()
                  const list = r.value.requests
                  delay = Math.max(1000, r.value.pollIntervalMs || 2000)
                  setRows(list)
                } catch {
                  if (signal.aborted || current !== version) return
                  setReview(null)
                  setRows(false)
                }
                timer = setTimeout(load, delay)
              }
              active.current = async ({ id, code }, decision) => {
                if (sending || signal.aborted) return
                sending = true
                ++version
                clearTimeout(timer)
                setBusy(true)
                setReview(null)
                setNotice('')
                let outcome = 'failed'
                try {
                  const r = await api.decidePairing(id, decision, signal)
                  if (r.ok) outcome = r.value
                } catch {
                  /* Never retry an authorization decision. */
                }
                if (signal.aborted) return
                setNotice({ code, outcome })
                setRows(null)
                setBusy(false)
                sending = false
                void load()
              }
              void load()
              return () => {
                active.current = null
                clearTimeout(timer)
                controller.abort()
              }
            }, [])
            const button = (key, fn) =>
              h(
                'button',
                {
                  key,
                  type: 'button',
                  disabled: busy,
                  onClick: fn,
                  style: {
                    font: 'inherit',
                    color: 'inherit',
                    background: 'transparent',
                    border: '1px solid currentColor',
                    borderRadius: 8,
                    padding: '5px 12px',
                    cursor: 'pointer',
                  },
                },
                t(key),
              )
            const expired =
              review && rows && !rows.some((x) => x.id === review.id && x.code === review.code)
            return h(
              'section',
              {
                style: {
                  padding: 20,
                  fontSize: 14,
                  lineHeight: 1.6,
                  overflowWrap: 'anywhere',
                  overflowY: 'auto',
                },
              },
              h('strong', { style: { fontSize: 17 } }, t('title')),
              h('p', null, t('hint')),
              h(
                'div',
                { role: 'status' },
                busy
                  ? t('busy')
                  : expired
                    ? review.code + ' · ' + t('unavailable')
                    : notice
                      ? notice.code + ' · ' + t(notice.outcome)
                      : '',
              ),
              !rows || !rows.length
                ? h('p', null, t(rows === false ? 'error' : rows ? 'empty' : 'loading'))
                : rows.map((x) => {
                    const checking = review?.id === x.id && review.code === x.code
                    return h(
                      'article',
                      {
                        key: x.id,
                        style: { borderTop: '1px solid currentColor', padding: '16px 0' },
                      },
                      h('strong', { style: { fontSize: 22, letterSpacing: 2 } }, x.code),
                      h(
                        'div',
                        null,
                        t('source'),
                        ': ',
                        x.sourceIp || t('unknown'),
                        ' · ',
                        x.authority,
                      ),
                      h('p', null, t('warning')),
                      h(
                        'div',
                        { style: { display: 'flex', gap: 10, flexWrap: 'wrap' } },
                        button('deny', () => active.current?.(x, 'deny')),
                        checking
                          ? button('cancel', () => setReview(null))
                          : button('allow', () => {
                              setNotice('')
                              setReview(x)
                            }),
                      ),
                      checking &&
                        h(
                          'div',
                          { style: { marginTop: 16 } },
                          button('confirm', () => active.current?.(x, 'allow')),
                        ),
                    )
                  }),
            )
          }
          scope.slots.inject('settings.section', () =>
            scope.slots.register(
              {
                name: 'settings.section',
                id: 'local-desktop-pairing',
                order: 25,
                label: () => t('title'),
              },
              Panel,
            ),
          )
        })
      },
    }
  },
})
