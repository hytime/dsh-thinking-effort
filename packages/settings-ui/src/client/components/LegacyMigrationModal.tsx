import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  LEGACY_FAILED_PREFIX,
  legacyCandidatesOf,
} from '@hytime/dsh-plugin-kit'
import {
  lastResultOf,
  pendingMigrationOf,
  readLegacyMigration,
  writeLegacyDecision,
  type LegacyMigrationRead,
} from '../legacy-migration.js'
import { iosPalette, type Palette } from '../theme.js'
import { LLM_PI_AI_NS } from '@hytime/dsh-plugin-kit'
import { ActionButton } from './Controls.js'
import type { SettingsApi, Translation } from '@hytime/dsh-plugin-kit'

/** Boot-time reads before the prompt gives up for this page load. */
const POLL_ATTEMPTS = 15
/** Delay between those reads, in milliseconds. */
const POLL_INTERVAL_MS = 2000

/** Keyboard-reachable controls, in document order; disabled controls are skipped. */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not(:disabled)',
  'input:not([type="hidden"]):not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

/**
 * Foreground layers owned by other parts of the shell. DSH portals its own
 * dialogs and menus to `<body>`, so they can sit above this modal; their keys
 * and focus must be left alone.
 */
const FOREGROUND_LAYER_SELECTOR = '[role="dialog"][aria-modal="true"], [data-menu-popup], [role="menu"]'

/** Body metadata siblings that gain nothing from `aria-hidden` or `inert`. */
const NON_VISUAL_BACKGROUND_TAGS = new Set(['BASE', 'LINK', 'META', 'NOSCRIPT', 'SCRIPT', 'STYLE', 'TEMPLATE', 'TITLE'])

/** Attributes this modal replaced on a background sibling, restored on close. */
interface SavedBackgroundState {
  readonly ariaHidden: string | null
  readonly inert: string | null
}

function foregroundOwnerOf(element: Element | null): Element | null {
  return element?.closest(FOREGROUND_LAYER_SELECTOR) ?? null
}

/** Whether focus belongs to another dialog or menu that owns its own keys. */
function focusOwnedByOtherLayer(dialog: HTMLElement, element: Element | null): boolean {
  const owner = foregroundOwnerOf(element)
  return owner !== null && owner !== dialog && !dialog.contains(owner)
}

function focusableElements(dialog: HTMLElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
    .filter((element) => element.closest('[inert], [hidden]') === null)
}

/**
 * Focus the dialog's marked control, its first enabled control, or the dialog
 * itself when every action is disabled (the submitting phase).
 */
function focusIntoDialog(dialog: HTMLElement, doc: Document): void {
  if (dialog.contains(doc.activeElement)) return
  const target = dialog.querySelector<HTMLElement>('[data-modal-autofocus]')
    ?? focusableElements(dialog)[0]
    ?? dialog
  target.focus({ preventScroll: true })
}

/**
 * Own keyboard focus for the lifetime of the prompt.
 *
 * The prompt opens asynchronously, so the previously focused element is
 * captured when the dialog actually enters the DOM, not when the plugin mounts.
 * Escape follows the Later button's non-destructive path; closing the dialog by
 * any means returns focus to the earlier owner.
 *
 * Background siblings are hidden with both `aria-hidden` and `inert` rather
 * than a portal: the overlay slot is already inside the shell's root, so the
 * siblings encountered while walking up to `<body>` are exactly the page
 * behind the dialog. A sibling that hosts another foreground dialog or menu is
 * left untouched so a newer layer can still take and restore focus.
 */
function useModalFocusTrap(
  open: boolean,
  dialogRef: { readonly current: HTMLDivElement | null },
  maskRef: { readonly current: HTMLDivElement | null },
  onEscape: () => void,
): void {
  useLayoutEffect(() => {
    if (!open) return undefined
    const dialog = dialogRef.current
    const mask = maskRef.current
    if (dialog === null || mask === null) return undefined

    const doc = dialog.ownerDocument
    const previousFocus = doc.activeElement instanceof HTMLElement ? doc.activeElement : null
    const hidden = new Map<HTMLElement, SavedBackgroundState>()

    const hideBackground = (): void => {
      let child: HTMLElement | null = mask
      while (child !== null && child !== doc.body) {
        const parent: HTMLElement | null = child.parentElement
        if (parent === null) break
        for (const sibling of Array.from(parent.children)) {
          if (sibling === child || !(sibling instanceof HTMLElement)) continue
          if (NON_VISUAL_BACKGROUND_TAGS.has(sibling.tagName) || hidden.has(sibling)) continue
          // A newer dialog or menu can sit above this one; making its subtree
          // inert would strand its focus and its eventual focus restoration.
          if (sibling.matches(FOREGROUND_LAYER_SELECTOR) || sibling.querySelector(FOREGROUND_LAYER_SELECTOR) !== null) continue
          hidden.set(sibling, {
            ariaHidden: sibling.getAttribute('aria-hidden'),
            inert: sibling.getAttribute('inert'),
          })
          sibling.setAttribute('aria-hidden', 'true')
          sibling.setAttribute('inert', '')
        }
        child = parent
      }
    }

    const restoreBackground = (): void => {
      for (const [element, state] of hidden) {
        if (state.ariaHidden === null) element.removeAttribute('aria-hidden')
        else element.setAttribute('aria-hidden', state.ariaHidden)
        if (state.inert === null) element.removeAttribute('inert')
        else element.setAttribute('inert', state.inert)
      }
      hidden.clear()
    }

    const focusin = (event: FocusEvent): void => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (dialog.contains(target)) {
        hideBackground()
        return
      }
      if (foregroundOwnerOf(target) !== null) {
        // Focus moved to a newer layer. Release the page so that layer can
        // restore its own focus when it closes.
        restoreBackground()
        return
      }
      // Focus tried to land on the page. Pull it back in, then hide the page
      // again; this also resumes this dialog after an earlier modal closes.
      focusIntoDialog(dialog, doc)
      hideBackground()
    }

    const keydown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229
        || event.ctrlKey || event.altKey || event.metaKey) return
      const target = event.target instanceof Element ? event.target : null
      if (focusOwnedByOtherLayer(dialog, doc.activeElement) || focusOwnedByOtherLayer(dialog, target)) return
      if (event.key === 'Escape' && !event.shiftKey) {
        event.preventDefault()
        if (!event.repeat) onEscape()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusableElements(dialog)
      const first = items[0] ?? dialog
      const last = items.at(-1) ?? dialog
      const focused = doc.activeElement
      const active = focused instanceof HTMLElement && dialog.contains(focused) ? focused : null
      // The container, a non-tabbable child, or focus outside the dialog starts
      // the cycle at an edge; middle controls keep their native traversal.
      const atEdge = active === null || active === dialog || !items.includes(active)
        || (event.shiftKey ? active === first : active === last)
      if (!atEdge) return
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus({ preventScroll: true })
    }

    doc.addEventListener('focusin', focusin, true)
    doc.addEventListener('keydown', keydown)
    // Another modal above this one keeps focus for now; the focusin listener
    // resumes this dialog when focus returns.
    if (!focusOwnedByOtherLayer(dialog, doc.activeElement)) {
      focusIntoDialog(dialog, doc)
      hideBackground()
    }

    return () => {
      doc.removeEventListener('focusin', focusin, true)
      doc.removeEventListener('keydown', keydown)
      restoreBackground()
      const focused = doc.activeElement
      if (previousFocus !== null && previousFocus.isConnected
        && previousFocus !== dialog && !dialog.contains(previousFocus)
        && previousFocus !== doc.body && previousFocus !== doc.documentElement
        && !focusOwnedByOtherLayer(dialog, focused)
        && previousFocus.closest('[inert], [hidden]') === null) {
        previousFocus.focus({ preventScroll: true })
      }
    }
  }, [dialogRef, maskRef, onEscape, open])
}

interface Props {
  readonly settings: SettingsApi
  readonly t: Translation
  readonly palette?: Palette
}

/**
 * `idle` is waiting for the Host to offer something, `submitting` is waiting for
 * the Host to finish acting on the decision the user just made. Only those two
 * poll; every other phase is the user's to resolve.
 */
type Phase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'asking'; readonly target: LegacyMigrationRead }
  | { readonly kind: 'submitting'; readonly target: LegacyMigrationRead }
  | { readonly kind: 'failed'; readonly target: LegacyMigrationRead; readonly reason: string }
  | { readonly kind: 'later' }

/**
 * The prompt for legacy data DSH's 0.1.7 settings rename stranded.
 *
 * It renders into the shell's overlay slot rather than into the plugin's
 * settings page, because the point is to ask before the user has any reason to
 * open Settings. It reads the control object the Host wrote into the plugin's
 * own section and writes back exactly one decision; the Host performs the
 * migration, so no file access happens here.
 *
 * The Client has no push channel for settings changes — its bridge answers
 * `describe`/`mutate` only — so the two waiting phases poll, bounded by
 * {@link POLL_ATTEMPTS}. `later` stops polling for this page load, which is what
 * keeps the dialog from reappearing the moment the user postpones it.
 */
export function LegacyMigrationModal({ settings, t, palette = iosPalette() }: Props) {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const dialogRef = useRef<HTMLDivElement>(null)
  const maskRef = useRef<HTMLDivElement>(null)
  const open = phase.kind !== 'idle' && phase.kind !== 'later'

  /**
   * The non-destructive exit used by Later, Escape, and the backdrop. A
   * submission the Host is still confirming keeps the dialog up, matching the
   * disabled Later button.
   */
  const postpone = useCallback((): void => {
    setPhase((previous) => (previous.kind === 'submitting' ? previous : { kind: 'later' }))
  }, [])

  useModalFocusTrap(open, dialogRef, maskRef, postpone)

  /**
   * A focused button that becomes disabled (the submitting phase disables every
   * action) can drop focus to `<body>`. Keep focus inside the dialog while it is
   * open, without stealing it from a newer dialog that took it meanwhile.
   */
  useLayoutEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    if (dialog === null) return
    const doc = dialog.ownerDocument
    if (dialog.contains(doc.activeElement) || focusOwnedByOtherLayer(dialog, doc.activeElement)) return
    focusIntoDialog(dialog, doc)
  }, [open, phase.kind])

  /**
   * One read. `current` is the phase this read belongs to, passed in rather than
   * read from state so the decision below is made against the phase the caller
   * scheduled it for.
   *
   * While `idle` a read that finds nothing must NOT settle: the Host arms the
   * prompt from its own `apply()`, which races the Client's mount, so "nothing
   * yet" and "nothing ever" are indistinguishable on a single read. Only the
   * attempt budget ends that wait. While `submitting` the Host is expected to
   * finish, so an outcome settles the phase.
   */
  const read = useCallback(async (current: Phase['kind']): Promise<void> => {
    let target: LegacyMigrationRead | undefined
    try {
      target = await readLegacyMigration(settings)
    } catch {
      return
    }
    if (target === undefined) return

    const result = lastResultOf(target.user)

    // The FAILURE is checked before `pending`, and that order is load-bearing:
    // when a write is refused the Host keeps `pending: true` WITH the candidates
    // intact, precisely so the prompt can show the reason and offer a retry.
    // Checking `pending` first would hide the reason forever and leave the dialog
    // stuck in a disabled submitting state.
    if (result.startsWith(LEGACY_FAILED_PREFIX)) {
      // `later` is sticky for this page load: a read already in flight when the
      // user postponed must not reopen the dialog.
      setPhase((previous) => (previous.kind === 'later'
        ? previous
        : { kind: 'failed', target, reason: result.slice(LEGACY_FAILED_PREFIX.length).trim() }))
      return
    }

    if (pendingMigrationOf(target.user) && legacyCandidatesOf(target.user).length > 0) {
      // ONLY `idle` may open the prompt from a read.
      //
      // `submitting` must not return here. The read that runs the moment the
      // user clicks happens before the Host has acted, so it still sees
      // `pending: true` with the candidates intact; reopening the prompt would
      // strand the phase at `asking`, which is not a polling phase, and the
      // dialog would never observe the Host's result — it stayed on screen after
      // a successful migration, with stale candidates and live buttons.
      // `later` and `failed` are settled states a late read must not disturb.
      setPhase((previous) => (previous.kind === 'idle' ? { kind: 'asking', target } : previous))
      return
    }

    // Nothing pending and nothing failed: if the Host was acting on a decision,
    // it is done. Otherwise keep waiting out the attempt budget.
    if (current === 'submitting') setPhase({ kind: 'later' })
  }, [settings])

  useEffect(() => {
    if (phase.kind !== 'idle' && phase.kind !== 'submitting') return undefined
    const scheduled = phase.kind
    let attempts = 0
    void read(scheduled)
    const timer = setInterval(() => {
      attempts += 1
      if (attempts >= POLL_ATTEMPTS) {
        clearInterval(timer)
        // A `submitting` phase that never settles — the host accepted the write
        // but stopped publishing its section, so nothing will ever confirm it —
        // must not leave every control disabled for the rest of the page load.
        // It becomes an actionable failure instead.
        if (scheduled === 'submitting') {
          setPhase((previous) => (previous.kind === 'submitting'
            ? { kind: 'failed', target: previous.target, reason: t('legacyMigrationTimedOut') }
            : previous))
        }
        return
      }
      void read(scheduled)
    }, POLL_INTERVAL_MS)
    return () => { clearInterval(timer) }
  }, [phase.kind, read, t])

  const commit = useCallback(async (
    target: LegacyMigrationRead,
    decision: 'migrate' | 'dismiss',
  ): Promise<void> => {
    setPhase({ kind: 'submitting', target })
    try {
      await writeLegacyDecision(settings, target, decision)
      // The host still has to act; `submitting` polls until it reports.
    } catch (error) {
      setPhase({
        kind: 'failed',
        target,
        reason: error instanceof Error ? error.message : String(error),
      })
    }
  }, [settings])

  if (phase.kind === 'idle' || phase.kind === 'later') return null

  const { target } = phase
  const candidates = legacyCandidatesOf(target.user)
  const busy = phase.kind === 'submitting'
  const sourceLabel = (source: string): string => {
    if (source === LLM_PI_AI_NS) return t('legacyMigrationSourceLive')
    if (source === 'settings.yaml') return t('legacyMigrationSourceDocument')
    if (source === 'settings.yaml.imported') return t('legacyMigrationSourceImported')
    // An unknown source is shown verbatim rather than mislabelled as one of the
    // three this release knows about.
    return source
  }

  return (
    <div
      ref={maskRef}
      data-testid="legacy-migration-mask"
      onClick={(event) => {
        // The backdrop is the non-destructive Later path; clicks that land on
        // the card or its controls must never close the dialog.
        if (event.target === event.currentTarget) postpone()
      }}
      onMouseDown={(event) => {
        // Keep focus on the dialog's controls when the backdrop is pressed.
        if (event.target === event.currentTarget) event.preventDefault()
      }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '24px',
        // The shell's own modal mask is rgba(0,0,0,0.24) with a 2px backdrop
        // blur, raised for dark themes. `iosPalette` carries no mask token, so
        // one value between the two covers both.
        background: 'rgba(0,0,0,0.32)',
        backdropFilter: 'blur(2px)',
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('legacyMigrationTitle')}
        tabIndex={-1}
        style={{
          display: 'flex', flexDirection: 'column', gap: '16px',
          width: 'min(560px, 100%)', maxHeight: '100%', overflow: 'hidden',
          // The shell's modal card is a 24px radius on the layer-2 fill with a
          // prominent elevation shadow and no border. The border is the one
          // addition: this card can open over an arbitrary page, and the raised
          // fill sits close enough to the mask in dark themes to need an edge.
          background: palette.raised, color: palette.text,
          border: `1px solid ${palette.border}`,
          borderRadius: '24px', padding: '22px 0 20px',
          boxShadow: '0 24px 60px rgba(0,0,0,0.42)',
          // Only interactive controls draw a focus ring; the container receives
          // programmatic focus when every action is disabled.
          outline: 'none',
        }}
      >
        <div style={{ padding: '0 24px', fontSize: '16px', lineHeight: '24px', fontWeight: 500 }}>
          {t('legacyMigrationTitle')}
        </div>
        {/* Header and footer stay put; a long candidate list scrolls between them. */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minHeight: 0, overflow: 'auto', padding: '0 24px' }}>
          <div style={{ fontSize: '13px', lineHeight: '19px', color: palette.secondary }}>
            {t('legacyMigrationBody', { count: candidates.length })}
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '4px' }}>
            {candidates.map((candidate) => (
              <li
                key={candidate.path.join('.')}
                data-testid="legacy-candidate"
                style={{
                  display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '6px',
                  padding: '6px 8px', border: `1px solid ${palette.border}`, borderRadius: '8px',
                  backgroundColor: palette.field,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: '11.5px', lineHeight: '16px',
                }}
              >
                <span style={{ color: palette.text, overflowWrap: 'anywhere' }}>{candidate.path.join('.')}</span>
                <span style={{ color: palette.secondary }}>=</span>
                <strong style={{ color: palette.accent, fontWeight: 700 }}>{String(candidate.value)}</strong>
                {/* The source flows after the value rather than being pushed to
                    the right edge: a long path wraps, and right-alignment then
                    stranded the label on a second line across a wide empty gap. */}
                <span style={{ padding: '0 6px', border: `1px solid ${palette.border}`, borderRadius: '999px', color: palette.secondary, fontFamily: 'inherit', fontSize: '10.5px', whiteSpace: 'nowrap' }}>
                  {sourceLabel(candidate.source)}
                </span>
              </li>
            ))}
          </ul>
          {phase.kind === 'failed' ? (
            <div
              role="alert"
              style={{
                padding: '6px 8px', border: `1px solid ${palette.dangerBorder}`, borderRadius: '8px',
                backgroundColor: palette.dangerBg, color: palette.danger,
                fontSize: '12px', lineHeight: '18px',
              }}
            >
              {t('legacyMigrationFailed', { reason: phase.reason })}
            </div>
          ) : null}
        </div>
        {/* One primary action, rightmost: the question is "migrate or not", so
            postponing and refusing carry less weight than accepting. */}
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', padding: '0 24px' }}>
          <ActionButton text={t('legacyMigrationLater')} onClick={postpone} disabled={busy} tone="ghost" palette={palette} testId="legacy-later" />
          <ActionButton text={t('legacyMigrationDismiss')} onClick={() => { void commit(target, 'dismiss') }} disabled={busy} palette={palette} testId="legacy-dismiss" />
          <ActionButton text={t('legacyMigrationApply')} onClick={() => { void commit(target, 'migrate') }} disabled={busy} tone="primary" palette={palette} icon="check" testId="legacy-apply" />
        </div>
      </div>
    </div>
  )
}
