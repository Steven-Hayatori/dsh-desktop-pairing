window.__ModuleLoader__.load({
  id: '@local/dsh-desktop-pairing',
  factory(require) {
    const { createElement: h, useEffect, useState, useRef } = require('react')
    const en = {
      title: 'Remote pairing',
      hint: 'On the new device, confirm the SSH tunnel uses port 18080. Open the address below there and request pairing. Compare the codes before approving. Changing from another port requires pairing again.',
      noLogin: 'DSH did not report a login time. Reconnect the target device before revoking.',
      add: 'How to add a device',
      devices: 'Known devices',
      rename: 'Set alias',
      saveAlias: 'Save',
      savingAlias: 'Saving…',
      savedAlias: 'Alias saved',
      saveFailed: 'Save not confirmed',
      aliasHint: 'Clear to restore the default name',
      aliasError: 'Device history or alias storage unavailable. Reopen settings to retry.',
      historical: 'History only',
      seen: 'Last observed online',
      limits:
        'History does not confirm access. Estimates use the last login + 30 days, not the actual credential expiry.',
      noDevices: 'No other devices reported by DSH.',
      deviceLoading: 'Reading devices…',
      deviceError: 'Device list unavailable. Retrying…',
      unbound:
        'This desktop is not identified yet. Reopen DSH to reconnect. If still unavailable, use Remote connection on a different paired browser.',
      live: 'Online',
      disconnected: 'Offline',
      preparing: 'Connecting',
      last: 'Last login',
      remaining: 'Estimated time left',
      days: 'd',
      hours: 'h',
      underHour: 'Under 1 hour',
      beyond: 'Estimate elapsed; expiry unknown',
      revoke: 'Revoke access',
      revokeConfirm: 'Confirm revocation',
      revokeWarning:
        'This signs out matching logins on this device, including other tabs. It does not revoke SSH access.',
      revoked: 'DSH confirmed sign-out.',
      partial: 'Partial result. Check this device again.',
      changed: 'Device or login changed. Review the list again.',
      rejected: 'No revocable login found here. Check the original host and device.',
      revoking: 'Revoking…',
      revokeFailed: 'Sign-out not confirmed. Check the device before retrying.',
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
      hint: '在新设备上确认 SSH 隧道使用本地端口 18080，再打开下方地址申请配对。两端配对码一致后再批准。从其他端口迁移需要重新配对。',
      noLogin: 'DSH 未报告登录时间，暂时无法核对授权。请让目标设备重连后再试。',
      add: '如何添加设备',
      devices: '已知设备',
      rename: '设置别名',
      saveAlias: '保存',
      savingAlias: '保存中…',
      savedAlias: '别名已保存',
      saveFailed: '未确认保存成功',
      aliasHint: '留空恢复默认名称',
      aliasError: '设备历史或别名读写失败，请重新打开设置重试。',
      historical: '历史记录',
      seen: '最近观察到在线',
      limits: '历史记录不代表授权仍有效。剩余时间按最近登录后 30 天估算，并非实际到期时间。',
      noDevices: '暂无设备记录。升级前的设备请重新连接一次。',
      deviceLoading: '正在读取设备…',
      deviceError: '无法读取设备，正在重试…',
      unbound:
        '当前桌面尚未完成身份识别。请重新打开 DSH；若仍无法撤销，请在另一台已配对浏览器的「远程连接」中操作。',
      live: '在线',
      disconnected: '离线',
      preparing: '连接中',
      last: '最近登录',
      remaining: '预计剩余',
      days: '天',
      hours: '小时',
      underHour: '不足 1 小时',
      beyond: '已过估算期限，实际状态未知',
      revoke: '撤销授权',
      revokeConfirm: '确认撤销',
      revokeWarning: '将退出此设备关联的登录，其他标签页也会受影响。不会撤销 SSH 访问权限。',
      revoked: 'DSH 已确认退登。',
      partial: '仅部分完成，请核实设备状态。',
      changed: '设备或登录信息已变化，请重新核对。',
      rejected: '当前未找到可撤销的授权，请核对原主机和设备。',
      revoking: '正在撤销…',
      revokeFailed: '未确认撤销结果，请先检查设备状态。',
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
    function deviceRules() {
      const hour = 3600000
      function estimate(login, now, t) {
        if (!Number.isFinite(login) || login <= 0 || login > now) return t('unknown')
        const left = (login - now) / hour + 30 * 24
        if (left <= 0) return t('beyond')
        if (left < 1) return t('underHour')
        const days = Math.floor(left / 24),
          hours = Math.floor(left % 24)
        return [days && `${days} ${t('days')}`, hours && `${hours} ${t('hours')}`]
          .filter(Boolean)
          .join(' ')
      }
      function directory(data) {
        return data.devices
          .filter(
            (d) =>
              d.id !== data.hostId &&
              d.id !== data.currentDeviceId &&
              !d.states.some((s) => s.source === 'dsh/admission' && s.status === 'pending'),
          )
          .sort((a, b) => (b.lastLoginAt || 0) - (a.lastLoginAt || 0))
      }
      function visible(data, history, names) {
        const rows = data ? directory(data) : []
        const seen = new Set([data?.hostId, data?.currentDeviceId, ...rows.map((d) => d.id)])
        // The archive is independent of the live directory, even during startup.
        for (const d of [...history, ...Object.keys(names).map((id) => ({ id }))]) {
          if (seen.has(d.id)) continue
          seen.add(d.id)
          rows.push({ ...d, historical: true, states: [] })
        }
        return rows
      }
      function matches(data, selection, history = []) {
        if (selection?.historical) {
          return (
            !!data.currentDeviceId &&
            selection.owner === data.currentDeviceId &&
            selection.host === data.hostId &&
            selection.id !== data.currentDeviceId &&
            selection.id !== data.hostId &&
            !data.devices.some((d) => d.id === selection.id) &&
            history.some(
              (d) =>
                d.id === selection.id &&
                d.seen === selection.seen &&
                Number.isFinite(d.lastLoginAt) &&
                d.lastLoginAt === selection.login,
            )
          )
        }
        return (
          !!selection &&
          !!data.currentDeviceId &&
          selection.owner === data.currentDeviceId &&
          selection.host === data.hostId &&
          directory(data).some(
            (d) =>
              d.id === selection.id &&
              d.lastLoginAt === selection.login &&
              Number.isFinite(d.lastLoginAt),
          )
        )
      }
      function result(r, id) {
        if (!r.ok)
          return r.error?.code === 'device-hub/device-required' ? 'unbound' : 'revokeFailed'
        const value = r.value
        if (value.status === 'rejected')
          return ['not-found', 'no-known-issuer'].includes(value.reason)
            ? 'rejected'
            : 'revokeFailed'
        if (value.deviceId !== id) return 'revokeFailed'
        if (
          value.status === 'completed' &&
          value.issuers.length &&
          value.issuers.every((x) => x.state === 'revoked')
        )
          return 'revoked'
        return value.issuers.some((x) => ['partial', 'revoked'].includes(x.state))
          ? 'partial'
          : 'revokeFailed'
      }
      return { estimate, directory, visible, matches, result }
    }
    const rules = deviceRules()
    return {
      inject: ['slots', 'locale', 'remote'],
      apply(ctx) {
        if (!('dshDesktop' in globalThis)) return
        ctx.effect(() => ctx.locale.register('localPairing', { en, zh }), 'pairing translations')
        const t = ctx.locale.bind('localPairing')
        ctx.inject(['remote.remoteConnection', 'remote.deviceHub'], (scope) => {
          const api = scope.remote.remoteConnection
          const hub = scope.remote.deviceHub
          const action = (key, onClick, disabled = false) =>
            h(
              'button',
              {
                key,
                type: 'button',
                disabled,
                onClick,
                style: {
                  font: 'inherit',
                  color: 'inherit',
                  background: 'transparent',
                  border: '1px solid currentColor',
                  borderRadius: 8,
                  padding: '5px 12px',
                  cursor: disabled ? 'default' : 'pointer',
                  opacity: disabled ? 0.55 : 1,
                },
              },
              t(key),
            )
          function Devices() {
            const [aliases, setAliases] = useState({})
            const [history, setHistory] = useState([])
            const archive = useRef([])
            const [edit, setEdit] = useState(null)
            const [saving, setSaving] = useState(false)
            const [aliasError, setAliasError] = useState(false)
            const aliasInput = useRef(null)
            const pending = useRef(null)
            const [feedback, setFeedback] = useState(null)
            function saveAlias() {
              if (!edit || pending.current) return
              const name = (aliasInput.current?.value ?? edit.name).trim()
              void updateAliases({ id: edit.id, name })
            }
            async function updateAliases(value, signal) {
              const controller = new AbortController()
              pending.current = controller
              const timeout = setTimeout(() => controller.abort(), 8000)
              if (value) setFeedback(null)
              setSaving(true)
              try {
                const res = await fetch('/api/local-desktop-pairing/aliases', {
                  method: value ? 'POST' : 'GET',
                  cache: 'no-store',
                  signal: controller.signal,
                  redirect: 'error',
                  headers: {
                    'X-DSH-Alias': '1',
                    'X-DSH-History': '1',
                    'Content-Type': 'application/json',
                  },
                  body: value ? JSON.stringify(value) : undefined,
                })
                if (!res.ok) throw Error(`HTTP ${res.status}`)
                const result = await res.json()
                if (signal?.aborted || pending.current !== controller) return
                // Older running hosts return the alias map directly until restarted.
                const names = Array.isArray(result.history) ? result.names : result
                if (value && (names[value.id] ?? '') !== value.name) throw Error('readback')
                setAliases(names)
                if (Array.isArray(result.history)) {
                  setHistory(result.history)
                  archive.current = result.history
                }
                setAliasError(!!result.failed)
                if (value) {
                  setFeedback({ id: value.id, text: t('savedAlias') })
                  setEdit(null)
                }
                return true
              } catch (error) {
                if (signal?.aborted || pending.current !== controller) return
                const code = controller.signal.aborted
                  ? '8s'
                  : /^(HTTP \d{3}|readback)$/.test(error.message)
                    ? error.message
                    : error.name
                if (value)
                  setFeedback({ id: value.id, text: `${t('saveFailed')} (${code})`, error: true })
                else setAliasError(code)
              } finally {
                clearTimeout(timeout)
                if (pending.current === controller) {
                  pending.current = null
                  if (!signal?.aborted) setSaving(false)
                }
              }
            }
            useEffect(() => {
              const controller = new AbortController()
              let retry
              async function initialize(attempt = 0) {
                const ok = await updateAliases(null, controller.signal)
                if (!ok && !controller.signal.aborted && attempt < 3) {
                  retry = setTimeout(
                    () => {
                      if (!pending.current && !aliasInput.current) void initialize(attempt + 1)
                    },
                    1000 * (attempt + 1),
                  )
                }
              }
              void initialize()
              return () => {
                clearTimeout(retry)
                controller.abort()
                pending.current?.abort()
                pending.current = null
              }
            }, [])
            const [data, setData] = useState(null),
              [choice, setChoice] = useState(null)
            const [status, setStatus] = useState(null),
              [working, setWorking] = useState(false)
            const submit = useRef(null)
            useEffect(() => {
              const controller = new AbortController(),
                { signal } = controller
              let timer,
                version = 0,
                sending = false
              async function read() {
                const r = await hub.list(signal)
                if (!r.ok) throw Error()
                return r.value
              }
              async function refresh() {
                const generation = ++version
                let next = false
                try {
                  next = await read()
                } catch {
                  /* An unavailable list must not enable sign-out. */
                }
                if (signal.aborted || generation !== version) return
                setData(next)
                setChoice((old) => (next && rules.matches(next, old, archive.current) ? old : null))
                timer = setTimeout(refresh, Math.max(1500, next?.pollIntervalMs || 4000))
              }
              submit.current = async (selection) => {
                if (sending || signal.aborted) return
                sending = true
                ++version
                clearTimeout(timer)
                setWorking(true)
                setChoice(null)
                setStatus(null)
                let outcome = 'revokeFailed'
                try {
                  let verified = []
                  if (selection.historical) {
                    const response = await fetch('/api/local-desktop-pairing/aliases', {
                      signal,
                      cache: 'no-store',
                      redirect: 'error',
                      headers: { 'X-DSH-Alias': '1', 'X-DSH-History': '1' },
                    })
                    if (!response.ok) throw Error()
                    verified = (await response.json()).history
                    if (!Array.isArray(verified)) throw Error()
                    archive.current = verified
                    setHistory(verified)
                  }
                  const latest = await read()
                  if (signal.aborted) return
                  outcome = rules.matches(latest, selection, verified)
                    ? rules.result(await hub.requestLogout(selection.id, signal), selection.id)
                    : 'changed'
                } catch {
                  /* Never retry a revocation automatically. */
                }
                if (signal.aborted) return
                setStatus({ name: selection.name, outcome })
                setWorking(false)
                setData(null)
                sending = false
                void refresh()
              }
              void refresh()
              return () => {
                controller.abort()
                clearTimeout(timer)
                submit.current = null
              }
            }, [])
            const rows = rules.visible(data, history, aliases)
            const observations = new Map(history.map((d) => [d.id, d.seen]))
            useEffect(() => {
              if (data && edit && !saving && !rows.some((d) => d.id === edit.id)) {
                setEdit(null)
                setStatus({ name: edit.id.slice(-8), outcome: 'changed' })
              }
            }, [data, edit, saving])
            return h(
              'section',
              { style: { marginTop: 24 } },
              h('strong', { style: { fontSize: 16 } }, t('devices')),
              aliasError &&
                h(
                  'p',
                  { role: 'alert' },
                  t('aliasError'),
                  typeof aliasError === 'string' ? ` (${aliasError})` : '',
                ),
              h('p', { style: { fontSize: 13 } }, t('limits')),
              data && !data.currentDeviceId && h('p', { role: 'status' }, t('unbound')),
              h(
                'div',
                { role: 'status' },
                working ? t('revoking') : status ? `${status.name} · ${t(status.outcome)}` : '',
              ),
              !rows.length &&
                h(
                  'p',
                  null,
                  t(data === false ? 'deviceError' : data ? 'noDevices' : 'deviceLoading'),
                ),
              rows.map((d) => {
                const original =
                  ([d.model, d.platform, d.browser?.name].filter(Boolean).join(' · ') ||
                    d.kind ||
                    t('unknown')) +
                  ' · ' +
                  d.id.slice(-8)
                const alias = aliases[d.id]
                const seen = observations.get(d.id)
                const name = alias ? `${alias} · ${original}` : original
                const editing = edit?.id === d.id
                const gateway = d.states.find((s) => s.source === 'dsh/gateway')?.status
                const state = d.historical
                  ? 'historical'
                  : gateway === 'live'
                    ? 'live'
                    : gateway === 'disconnected'
                      ? 'disconnected'
                      : d.states.some(
                            (s) => s.source === 'dsh/admission' && s.status === 'preparing',
                          )
                        ? 'preparing'
                        : 'unknown'
                const known = Number.isFinite(d.lastLoginAt) && d.lastLoginAt > 0
                const selected =
                  !!data && choice?.id === d.id && rules.matches(data, choice, history)
                return h(
                  'article',
                  { key: d.id, style: { borderTop: '1px solid currentColor', padding: '14px 0' } },
                  h(
                    'div',
                    {
                      style: {
                        display: 'flex',
                        gap: 10,
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                      },
                    },
                    h('strong', null, alias || original),
                    h('span', null, t(state)),
                  ),
                  alias && h('div', { style: { fontSize: 13 } }, original),
                  seen &&
                    state !== 'live' &&
                    h('div', null, `${t('seen')}: ${new Date(seen).toLocaleString()}`),
                  h(
                    'div',
                    null,
                    `${t('last')}: ${known ? new Date(d.lastLoginAt).toLocaleString() : t('unknown')}`,
                  ),
                  h(
                    'div',
                    { style: { marginBottom: 8 } },
                    `${t('remaining')}: ${rules.estimate(d.lastLoginAt, Date.now(), t)}`,
                  ),
                  !known && h('p', null, t('noLogin')),
                  editing
                    ? h(
                        'div',
                        { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
                        h('input', {
                          ref: aliasInput,
                          autoFocus: true,
                          'aria-label': t('rename'),
                          placeholder: t('aliasHint'),
                          maxLength: 40,
                          style: {
                            color: 'inherit',
                            background: 'transparent',
                            border: '1px solid currentColor',
                            borderRadius: 8,
                            padding: '6px 10px',
                            minWidth: 0,
                          },
                          defaultValue: edit.name,
                          disabled: saving,
                          onKeyDown: (e) => {
                            if (e.nativeEvent.isComposing || saving) return
                            if (e.key === 'Enter' || e.key === 'Escape') {
                              e.preventDefault()
                              e.stopPropagation()
                              if (e.key === 'Escape') setEdit(null)
                              else saveAlias()
                            }
                          },
                        }),
                        action(saving ? 'savingAlias' : 'saveAlias', saveAlias, saving),
                        action('cancel', () => setEdit(null), saving),
                      )
                    : !selected &&
                        h(
                          'span',
                          { style: { marginRight: 8 } },
                          action(
                            'rename',
                            () => {
                              setChoice(null)
                              setFeedback(null)
                              setEdit({ id: d.id, name: alias || '' })
                            },
                            working || saving || !!edit,
                          ),
                        ),
                  feedback?.id === d.id &&
                    h('div', { role: feedback.error ? 'alert' : 'status' }, feedback.text),
                  !editing &&
                    (selected
                      ? h(
                          'div',
                          null,
                          action('cancel', () => setChoice(null)),
                          h('p', null, t('revokeWarning')),
                          action('revokeConfirm', () => submit.current?.(choice), working),
                        )
                      : action(
                          'revoke',
                          () => {
                            setStatus(null)
                            setChoice({
                              id: d.id,
                              host: data.hostId,
                              owner: data.currentDeviceId,
                              login: d.lastLoginAt,
                              historical: d.historical,
                              seen: d.seen,
                              name,
                            })
                          },
                          working ||
                            !!edit ||
                            !data?.currentDeviceId ||
                            !known ||
                            (d.historical && data.devices.some((device) => device.id === d.id)),
                        )),
                )
              }),
            )
          }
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
            const button = (key, fn) => action(key, fn, busy)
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
              h(
                'details',
                { style: { marginTop: 10 } },
                h('summary', { style: { cursor: 'pointer' } }, t('add')),
                h('p', null, t('hint')),
                h('code', null, 'http://127.0.0.1:18080/'),
              ),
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
              h(Devices),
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
