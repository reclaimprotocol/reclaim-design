import {
  getCopyValue,
  milliseconds,
  nextTheme,
  normalizeTheme,
  type ThemeName,
} from './core.js';

export {milliseconds};
export {clearToasts, showToast} from './toast.js';
export type {ToastOptions, ToastPlacement, ToastTone} from './toast.js';

export type ReclaimRoot = Document | HTMLElement;
export interface ReclaimController {
  destroy(): void;
}
export interface ThemeController extends ReclaimController {
  apply(theme: unknown, persist?: boolean): 'light' | 'dark';
}
export interface LoadingOperation {
  complete(): void;
}
export interface LoadingController extends ReclaimController {
  begin(target: string | HTMLElement): LoadingOperation;
}
/** Which attribute carries the theme: `data-theme`, a `dark`/`light` class, or both. */
export type ThemeAttribute = 'data-theme' | 'class' | 'both';
export interface ThemeControllerOptions {
  storage?: Storage | null;
  storageKey?: string;
  /** Use the operating system theme until the person picks one. Defaults to `true`. */
  followSystem?: boolean;
  /** Defaults to `data-theme`. Use `class` or `both` with next-themes, Tailwind's `dark:` or similar. */
  attribute?: ThemeAttribute;
}
export interface CopyControllerOptions {
  clipboard?: Pick<Clipboard, 'writeText'>;
}
export type OverlayDismissReason = 'escape' | 'outside';
export interface DismissibleOverlayControllerOptions {
  roots: readonly HTMLElement[];
  onDismiss: (reason: OverlayDismissReason) => void;
}

// A click on an icon lands on its SVG, so count it as a click on the
// element that holds the icon.
const eventElement = (event: Event): HTMLElement | null => {
  const {target} = event;
  if (target instanceof HTMLElement) {
    return target;
  }
  return target instanceof SVGElement
    ? (target.closest('svg')?.parentElement ?? null)
    : null;
};

// `instanceof Document` throws where Document isn't defined (Node, workers).
const isDocument = (root: ReclaimRoot | null | undefined): root is Document =>
  (root as Node | null | undefined)?.nodeType === 9;

const selectorEscape = (value: string): string =>
  typeof globalThis.CSS?.escape === 'function'
    ? CSS.escape(value)
    : String(value).replace(/["\\]/g, '\\$&');

/** Close a portalled overlay when a pointer lands outside it or Escape is pressed. */
export function createDismissibleOverlayController({
  roots,
  onDismiss,
}: DismissibleOverlayControllerOptions): ReclaimController {
  const documentRoot = roots[0]?.ownerDocument;
  if (!documentRoot) {
    return {destroy() {}};
  }
  const onPointerDown = (event: PointerEvent) => {
    const target = event.target;
    if (target instanceof Node && roots.some(root => root.contains(target))) {
      return;
    }
    onDismiss('outside');
  };
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') {
      return;
    }
    event.preventDefault();
    onDismiss('escape');
  };
  documentRoot.addEventListener(
    'pointerdown',
    onPointerDown as EventListener,
    true,
  );
  documentRoot.addEventListener('keydown', onKeydown as EventListener);
  return {
    destroy() {
      documentRoot.removeEventListener(
        'pointerdown',
        onPointerDown as EventListener,
        true,
      );
      documentRoot.removeEventListener('keydown', onKeydown as EventListener);
    },
  };
}

function targetFrom(
  trigger: HTMLElement,
  root: ReclaimRoot,
): HTMLElement | null {
  const id =
    trigger.dataset.dialogOpen ||
    trigger.dataset.dialogClose ||
    trigger.getAttribute('aria-controls');
  return id ? root.querySelector(`#${selectorEscape(id)}`) : null;
}

/** Reads `localStorage` without throwing in sandboxed or storage-blocked frames. */
const safeStorage = (): Storage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};
const readStored = (storage: Storage | null | undefined, key: string) => {
  try {
    return storage?.getItem?.(key) ?? null;
  } catch {
    return null;
  }
};
const writeStored = (
  storage: Storage | null | undefined,
  key: string,
  value: string,
) => {
  try {
    storage?.setItem?.(key, value);
  } catch {
    /* The theme still applies; it just isn't remembered. */
  }
};

const themeOf = (element: Element | null | undefined) => {
  if (!element) {
    return undefined;
  }
  const attribute = element.getAttribute('data-theme');
  if (attribute === 'dark' || attribute === 'light') {
    return attribute;
  }
  if (element.classList.contains('dark')) {
    return 'dark';
  }
  return element.classList.contains('light') ? 'light' : undefined;
};

const writeTheme = (
  element: HTMLElement,
  theme: ThemeName,
  attribute: ThemeAttribute,
) => {
  if (attribute !== 'class') {
    element.dataset.theme = theme;
  }
  if (attribute !== 'data-theme') {
    element.classList.toggle('dark', theme === 'dark');
    element.classList.toggle('light', theme === 'light');
  }
  element.style.colorScheme = theme;
};

/**
 * Returns a small inline script that applies the saved or system theme before
 * the first paint, so a dark page never flashes light. Put it in `<head>`, or
 * as the first child of the `[data-theme-root]` element it should theme. Pass
 * the same options you give the theme controller.
 */
export function themeInitScript({
  storageKey = 'reclaim-theme',
  followSystem = true,
  attribute = 'data-theme',
}: Pick<
  ThemeControllerOptions,
  'storageKey' | 'followSystem' | 'attribute'
> = {}): string {
  return `(function(){var k=${JSON.stringify(storageKey)},f=${followSystem ? 1 : 0},a=${JSON.stringify(attribute)},s=document.currentScript,r=(s&&s.closest&&s.closest("[data-theme-root]"))||document.documentElement,t=null;try{t=localStorage.getItem(k)}catch(e){}if(t!=="dark"&&t!=="light"){t=f?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):null}if(!t)return;if(a!=="class")r.setAttribute("data-theme",t);if(a!=="data-theme"){r.classList.toggle("dark",t==="dark");r.classList.toggle("light",t==="light")}r.style.colorScheme=t})();`;
}

/** Dispatched on the themed element, bubbling, whenever the theme changes. */
export const THEME_CHANGE_EVENT = 'reclaim:themechange';
export type ThemeChangeEvent = CustomEvent<{theme: ThemeName}>;

export function createThemeController(
  root: ReclaimRoot,
  {
    storage = safeStorage(),
    storageKey = 'reclaim-theme',
    followSystem = true,
    attribute = 'data-theme',
  }: ThemeControllerOptions = {},
): ThemeController {
  const documentRoot = isDocument(root) ? root : root.ownerDocument;
  const html = documentRoot?.documentElement;
  // Looked up on every use: htmx, React, Vue and friends replace the theme
  // root, and a stale reference would theme a detached element.
  const target = () =>
    root.querySelector<HTMLElement>('[data-theme-root]') ||
    (isDocument(root) ? root.documentElement : root);
  let current: ThemeName = normalizeTheme(
    themeOf(target()) ?? themeOf(html),
    'light',
  );
  const sync = () => {
    const element = target();
    writeTheme(element, current, attribute);
    // An early theme script may have themed <html>; keep it in step so the
    // page outside the theme root never disagrees with it.
    if (html && html !== element && themeOf(html)) {
      writeTheme(html, current, attribute);
    }
    root
      .querySelectorAll('[data-theme-toggle]')
      .forEach(button =>
        button.setAttribute('aria-pressed', String(current === 'dark')),
      );
    return element;
  };
  const apply = (theme: unknown, persist = true) => {
    const previous = current;
    current = normalizeTheme(theme, current);
    const element = sync();
    if (persist) {
      writeStored(storage, storageKey, current);
    }
    if (current !== previous) {
      element.dispatchEvent(
        new CustomEvent(THEME_CHANGE_EVENT, {
          bubbles: true,
          detail: {theme: current},
        }),
      );
    }
    return current;
  };
  const saved = readStored(storage, storageKey);
  const system =
    followSystem && !saved
      ? globalThis.matchMedia?.('(prefers-color-scheme: dark)')
      : undefined;
  const applySystem = () => apply(system?.matches ? 'dark' : 'light', false);
  if (saved) {
    apply(saved, false);
  } else if (system) {
    applySystem();
    system.addEventListener('change', applySystem);
  } else if (themeOf(target()) || themeOf(html)) {
    sync();
  }
  const onClick = (event: Event) => {
    const button = eventElement(event)?.closest<HTMLElement>(
      '[data-theme-toggle]',
    );
    if (!button) {
      return;
    }
    system?.removeEventListener('change', applySystem);
    apply(nextTheme(current));
  };
  root.addEventListener('click', onClick);
  // A swapped-in theme root or toggle picks up the current theme.
  const observer =
    typeof MutationObserver === 'function' && html
      ? new MutationObserver(records => {
          const added = records.some(record =>
            [...record.addedNodes].some(
              node =>
                node instanceof Element &&
                (node.matches('[data-theme-root], [data-theme-toggle]') ||
                  node.querySelector('[data-theme-root], [data-theme-toggle]')),
            ),
          );
          if (added) {
            sync();
          }
        })
      : null;
  observer?.observe(isDocument(root) ? html! : root, {
    childList: true,
    subtree: true,
  });
  return {
    apply,
    destroy: () => {
      root.removeEventListener('click', onClick);
      system?.removeEventListener('change', applySystem);
      observer?.disconnect();
    },
  };
}

export function createDialogController(root: ReclaimRoot): ReclaimController {
  const documentRoot = isDocument(root) ? root : root.ownerDocument;
  const openers = new WeakMap<HTMLElement, HTMLElement>();
  const focusable = (dialog: HTMLElement) =>
    [
      ...dialog.querySelectorAll<HTMLElement>(
        'a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ].filter(
      item => !item.hidden && item.getAttribute('aria-hidden') !== 'true',
    );
  // Land on what the person came to fill in: an `autofocus` element, else the
  // first field in the body, else the first control. Native `showModal()`
  // would otherwise focus the header's Close button.
  const focusFirst = (dialog: HTMLElement) => {
    const preferred =
      dialog.querySelector<HTMLElement>('[autofocus]') ||
      dialog.querySelector<HTMLElement>(
        '.rc-dialog__body :is(input:not([type=hidden]), select, textarea):not(:disabled)',
      ) ||
      dialog.querySelector<HTMLElement>(
        '.rc-dialog__body :is(button, a[href], [tabindex]:not([tabindex="-1"])):not(:disabled)',
      );
    (preferred ?? focusable(dialog)[0])?.focus();
  };
  // A server can render a dialog `open` but not modal. Upgrade those so they
  // trap focus and block the page like one opened by a button.
  const upgrade = (scope: ParentNode) => {
    scope
      .querySelectorAll<HTMLDialogElement>('dialog.rc-dialog[open]')
      .forEach(dialog => {
        let modal = true;
        try {
          modal = dialog.matches(':modal');
        } catch {
          return;
        }
        if (!modal && dialog.isConnected) {
          dialog.close();
          dialog.showModal();
          queueMicrotask(() => focusFirst(dialog));
        }
      });
  };
  const close = (dialog: HTMLElement | null) => {
    if (!dialog?.hasAttribute('open')) {
      return;
    }
    if (dialog instanceof HTMLDialogElement) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
    openers.get(dialog)?.focus?.();
  };
  const onClick = (event: Event) => {
    const opener =
      eventElement(event)?.closest<HTMLElement>('[data-dialog-open]');
    if (opener) {
      const dialog = targetFrom(opener, root);
      if (!dialog) {
        return;
      }
      openers.set(dialog, opener);
      if (dialog instanceof HTMLDialogElement) {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      queueMicrotask(() => focusFirst(dialog));
      return;
    }
    const closer = eventElement(event)?.closest<HTMLElement>(
      '[data-dialog-close]',
    );
    if (!closer) {
      return;
    }
    const dialog =
      targetFrom(closer, root) || closer.closest('dialog, [role=dialog]');
    if (!dialog) {
      return;
    }
    close(dialog);
  };
  const onKeydown = (event: KeyboardEvent) => {
    const dialog = eventElement(event)?.closest<HTMLElement>(
      'dialog[open], [role="dialog"][open]',
    );
    if (!dialog) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      close(dialog);
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const items = focusable(dialog);
    if (!items.length) {
      return;
    }
    const first = items[0];
    const last = items.at(-1);
    if (event.shiftKey && documentRoot.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && documentRoot.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  const onPointerDown = (event: PointerEvent) => {
    const dialog = eventElement(event)?.closest<HTMLElement>(
      'dialog[open], [role="dialog"][open]',
    );
    if (dialog) {
      return;
    }
    const openDialog = root.querySelector<HTMLElement>(
      'dialog[open], [role="dialog"][open]',
    );
    if (openDialog) {
      close(openDialog);
    }
  };
  const onNativeBackdropClick = (event: Event) => {
    const dialog = eventElement(event);
    if (dialog?.matches?.('dialog[open]') && event.target === dialog) {
      close(dialog);
    }
  };
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeydown as EventListener);
  documentRoot.addEventListener(
    'pointerdown',
    onPointerDown as EventListener,
    true,
  );
  root.addEventListener('click', onNativeBackdropClick);
  // Dialogs opened another way (a native `command="show-modal"` button, a
  // framework calling `showModal()`, an htmx swap) get the same first focus.
  // `toggle` doesn't bubble, so listen in the capture phase.
  const onToggle = (event: Event) => {
    const dialog = eventElement(event);
    if (
      (event as Event & {newState?: string}).newState === 'open' &&
      dialog?.matches?.('dialog.rc-dialog') &&
      event.target === dialog
    ) {
      focusFirst(dialog);
    }
  };
  root.addEventListener('toggle', onToggle, true);
  upgrade(root);
  const observer =
    typeof MutationObserver === 'function'
      ? new MutationObserver(records =>
          records.forEach(record =>
            record.addedNodes.forEach(node => {
              if (node instanceof Element) {
                upgrade(node.parentNode ?? node);
              }
            }),
          ),
        )
      : null;
  observer?.observe(isDocument(root) ? root.documentElement : root, {
    childList: true,
    subtree: true,
  });
  return {
    destroy: () => {
      observer?.disconnect();
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeydown as EventListener);
      documentRoot.removeEventListener(
        'pointerdown',
        onPointerDown as EventListener,
        true,
      );
      root.removeEventListener('click', onNativeBackdropClick);
      root.removeEventListener('toggle', onToggle, true);
    },
  };
}

export function createCopyController(
  root: ReclaimRoot,
  {clipboard = globalThis.navigator?.clipboard}: CopyControllerOptions = {},
): ReclaimController {
  const timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
  let liveRegion: HTMLElement | null = null;
  const announce = (message: string) => {
    const doc = isDocument(root) ? root : root.ownerDocument;
    if (!liveRegion?.isConnected) {
      liveRegion = doc.createElement('div');
      liveRegion.className = 'rc-visually-hidden';
      liveRegion.setAttribute('role', 'status');
      doc.body.append(liveRegion);
    }
    liveRegion.textContent = message;
  };
  const onClick = async (event: Event) => {
    const button = eventElement(event)?.closest<HTMLElement>('[data-copy]');
    if (!button) {
      return;
    }
    const source = button.dataset.copySource
      ? root.querySelector(button.dataset.copySource)
      : null;
    const value = getCopyValue({
      text: button.dataset.copyText,
      sourceText: source?.textContent,
    });
    if (!value) {
      return;
    }
    try {
      await clipboard?.writeText?.(value);
      button.dataset.copyState = 'copied';
      announce(button.dataset.copyDoneLabel ?? 'Copied');
      button.dispatchEvent(
        new CustomEvent('reclaim:copy', {bubbles: true, detail: {value}}),
      );
      clearTimeout(timers.get(button));
      timers.set(
        button,
        setTimeout(() => {
          delete button.dataset.copyState;
        }, 1600),
      );
    } catch {
      button.dataset.copyState = 'failed';
      announce(button.dataset.copyFailedLabel ?? 'Copy failed');
      button.dispatchEvent(
        new CustomEvent('reclaim:copyerror', {bubbles: true, detail: {value}}),
      );
    }
  };
  root.addEventListener('click', onClick);
  return {
    destroy() {
      root.removeEventListener('click', onClick);
      liveRegion?.remove();
    },
  };
}

export function createSegmentController(root: ReclaimRoot): ReclaimController {
  const setActive = (button: HTMLButtonElement) => {
    const group =
      button.closest<HTMLElement>('[data-segment-group]') ||
      button.parentElement;
    const multi = group?.dataset.segmentGroup === 'multiple';
    const willSelect = multi
      ? button.getAttribute('aria-pressed') !== 'true'
      : true;
    group?.querySelectorAll<HTMLElement>('[data-segment]').forEach(item => {
      const selected =
        item === button
          ? willSelect
          : multi
            ? item.getAttribute('aria-pressed') === 'true'
            : false;
      item.setAttribute('aria-pressed', String(selected));
      item.setAttribute('aria-selected', String(selected));
      const panelId = item.getAttribute('aria-controls');
      if (panelId) {
        const panel = root.querySelector<HTMLElement>(
          `#${selectorEscape(panelId)}`,
        );
        if (panel) {
          panel.hidden = !selected;
        }
      }
    });
    button.dispatchEvent(
      new CustomEvent('reclaim:segmentchange', {
        bubbles: true,
        detail: {value: button.dataset.value, selected: willSelect},
      }),
    );
  };
  const onClick = (event: Event) => {
    const button =
      eventElement(event)?.closest<HTMLButtonElement>('[data-segment]');
    if (button && !button.disabled) {
      setActive(button);
    }
  };
  const onKeydown = (event: KeyboardEvent) => {
    const button =
      eventElement(event)?.closest<HTMLButtonElement>('[data-segment]');
    if (
      !button ||
      !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)
    ) {
      return;
    }
    const group =
      button.closest<HTMLElement>('[data-segment-group]') ||
      button.parentElement;
    if (!group) {
      return;
    }
    const buttons = [
      ...group.querySelectorAll<HTMLButtonElement>(
        '[data-segment]:not(:disabled)',
      ),
    ];
    const current = buttons.indexOf(button);
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : (current + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) %
            buttons.length;
    event.preventDefault();
    buttons[next]?.focus();
    setActive(buttons[next]);
  };
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeydown as EventListener);
  return {
    destroy: () => {
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeydown as EventListener);
    },
  };
}

export function createComboboxController(root: ReclaimRoot): ReclaimController {
  const INPUT = 'input[role=combobox], input[data-combobox-input]';
  let optionIds = 0;
  const getBox = (node: HTMLElement) =>
    node.closest<HTMLElement>('[data-combobox]');
  // A remote combobox gets its options from the server (for example with
  // htmx), so it doesn't filter them here. A hidden `[data-combobox-value]`
  // input holds the chosen value while the text input shows its label.
  const isRemote = (box: HTMLElement) =>
    box.hasAttribute('data-combobox-remote');
  const valueInput = (box: HTMLElement) =>
    box.querySelector<HTMLInputElement>('input[data-combobox-value]');
  const filter = (input: HTMLInputElement) => {
    const box = getBox(input);
    if (!box) {
      return;
    }
    if (!isRemote(box)) {
      const query = input.value.trim().toLocaleLowerCase();
      box.querySelectorAll<HTMLElement>('[role=option]').forEach(option => {
        option.hidden = !option.textContent.toLocaleLowerCase().includes(query);
      });
    }
    setOpen(box, true);
  };
  const choose = (option: HTMLElement) => {
    const box = getBox(option);
    const input = box?.querySelector<HTMLInputElement>(INPUT);
    if (!box || !input) {
      return;
    }
    box
      .querySelectorAll<HTMLElement>('[role=option]')
      .forEach(item =>
        item.setAttribute('aria-selected', String(item === option)),
      );
    const hidden = valueInput(box);
    const label = option.dataset.label ?? option.textContent?.trim() ?? '';
    if (hidden) {
      hidden.value = option.dataset.value ?? '';
      input.value = '';
      input.placeholder = label;
      // The choice usually reloads the page; a focused input would reopen.
      input.blur();
    } else {
      input.value = option.dataset.value ?? label;
    }
    setOpen(box, false);
    (hidden ?? input).dispatchEvent(new Event('change', {bubbles: true}));
    box.dispatchEvent(
      new CustomEvent('reclaim:comboboxchange', {
        bubbles: true,
        detail: {value: hidden?.value ?? input.value},
      }),
    );
  };
  const onInput = (event: Event) => {
    const target = eventElement(event);
    if (target?.matches(`[data-combobox] :is(${INPUT})`)) {
      filter(target as HTMLInputElement);
    }
  };
  const setOpen = (box: HTMLElement, open: boolean) => {
    const list = box.querySelector<HTMLElement>('[role=listbox]');
    if (list) {
      list.hidden = !open;
    }
    const input = box.querySelector<HTMLInputElement>(INPUT);
    input?.setAttribute('aria-expanded', String(open));
    if (!open && valueInput(box) && input) {
      // The chosen label stays in the placeholder; closing drops the search.
      input.value = '';
      setActive(box, null);
    }
  };
  const setActive = (box: HTMLElement, option: HTMLElement | null) => {
    box
      .querySelectorAll<HTMLElement>('[role=option][data-active]')
      .forEach(item => item.removeAttribute('data-active'));
    const input = box.querySelector<HTMLInputElement>(INPUT);
    if (!option) {
      input?.removeAttribute('aria-activedescendant');
      return;
    }
    option.dataset.active = 'true';
    option.id ||= `${box.id || 'rc-combobox'}-option-${++optionIds}`;
    input?.setAttribute('aria-activedescendant', option.id);
    option.scrollIntoView({block: 'nearest'});
  };
  const onFocusin = (event: Event) => {
    const target = eventElement(event);
    const box = target && getBox(target);
    if (box && target.matches(INPUT)) {
      setOpen(box, true);
    }
  };
  // The text input of a combobox with a value input is only for searching;
  // its own change event must not submit the surrounding form.
  const onChange = (event: Event) => {
    const target = eventElement(event);
    const box = target && getBox(target);
    if (box && valueInput(box) && target.matches(INPUT)) {
      event.stopPropagation();
    }
  };
  const onClick = (event: Event) => {
    const target = eventElement(event);
    const option = target?.closest<HTMLElement>(
      '[data-combobox] [role=option]',
    );
    if (option) {
      // A link option navigates on its own.
      if (option.matches('a[href]')) {
        const box = getBox(option);
        if (box) {
          setOpen(box, false);
        }
        return;
      }
      choose(option);
      return;
    }
    const trigger = target?.closest<HTMLElement>(
      '[data-combobox] .rc-combobox__trigger',
    );
    const box = trigger && getBox(trigger);
    if (box) {
      const list = box.querySelector<HTMLElement>('[role=listbox]');
      setOpen(box, Boolean(list?.hidden));
      return;
    }
    (isDocument(root) ? root : root.ownerDocument)
      .querySelectorAll<HTMLElement>('[data-combobox]')
      .forEach(item => {
        if (!target || !item.contains(target)) {
          setOpen(item, false);
        }
      });
  };
  const onKeydown = (event: KeyboardEvent) => {
    const target = eventElement(event);
    const input = target?.matches(`[data-combobox] :is(${INPUT})`)
      ? (target as HTMLInputElement)
      : null;
    if (!input) {
      return;
    }
    const box = getBox(input);
    if (!box) {
      return;
    }
    const visible = [
      ...box.querySelectorAll<HTMLElement>('[role=option]:not([hidden])'),
    ];
    if (event.key === 'Escape') {
      setOpen(box, false);
      return;
    }
    if (valueInput(box)) {
      // Arrows move the highlight; Enter chooses it.
      const active = box.querySelector<HTMLElement>(
        '[role=option][data-active]',
      );
      if (
        (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
        visible.length
      ) {
        event.preventDefault();
        setOpen(box, true);
        const index = active ? visible.indexOf(active) : -1;
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActive(
          box,
          visible[(index + step + visible.length) % visible.length] ?? null,
        );
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (active) {
          if (active.matches('a[href]')) {
            active.click();
          } else {
            choose(active);
          }
        }
      }
      return;
    }
    const selected = box.querySelector<HTMLElement>(
      '[role=option][aria-selected=true]',
    );
    if (event.key === 'ArrowDown' && visible.length) {
      event.preventDefault();
      choose(
        visible[
          Math.min(
            visible.length - 1,
            Math.max(0, selected ? visible.indexOf(selected) + 1 : 0),
          )
        ],
      );
    }
    if (event.key === 'Enter' && selected) {
      event.preventDefault();
      choose(selected);
    }
  };
  root.addEventListener('input', onInput);
  root.addEventListener('focusin', onFocusin);
  root.addEventListener('change', onChange, true);
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeydown as EventListener);
  return {
    destroy: () => {
      root.removeEventListener('input', onInput);
      root.removeEventListener('focusin', onFocusin);
      root.removeEventListener('change', onChange, true);
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeydown as EventListener);
    },
  };
}

export function createExpansionController(
  root: ReclaimRoot,
): ReclaimController {
  const onClick = (event: Event) => {
    const trigger = eventElement(event)?.closest<HTMLElement>(
      '[data-expand-controls]',
    );
    if (!trigger) {
      return;
    }
    const controls = trigger.dataset.expandControls;
    if (!controls) {
      return;
    }
    const target = root.querySelector<HTMLElement>(
      `#${selectorEscape(controls)}`,
    );
    if (!target) {
      return;
    }
    const expanded = trigger.getAttribute('aria-expanded') !== 'true';
    trigger.setAttribute('aria-expanded', String(expanded));
    target.hidden = !expanded;
  };
  root.addEventListener('click', onClick);
  return {destroy: () => root.removeEventListener('click', onClick)};
}

export function createGlowController(root: ReclaimRoot): ReclaimController {
  const timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
  const targetFor = (event: Event) =>
    eventElement(event)?.closest<HTMLElement>(
      '[data-glass], [data-tile], [data-chip], [data-seg], [data-segment], details.rc-expansion > summary, button, .rc-button',
    );
  const position = (event: PointerEvent, target?: HTMLElement | null) => {
    if (!target) {
      return null;
    }
    const bounds = target.getBoundingClientRect();
    if (!bounds.width || !bounds.height) {
      return target;
    }
    target.style.setProperty(
      '--rc-pointer-x',
      `${((event.clientX - bounds.left) / bounds.width) * 100}%`,
    );
    target.style.setProperty(
      '--rc-pointer-y',
      `${((event.clientY - bounds.top) / bounds.height) * 100}%`,
    );
    return target;
  };
  const onMove = (event: PointerEvent) => {
    position(event, targetFor(event));
  };
  const onDown = (event: PointerEvent) => {
    const target = position(event, targetFor(event));
    if (!target) {
      return;
    }
    clearTimeout(timers.get(target));
    target.dataset.pointerActive = 'true';
  };
  const onEnd = (event: PointerEvent) => {
    const target = targetFor(event);
    if (!target) {
      return;
    }
    clearTimeout(timers.get(target));
    timers.set(
      target,
      setTimeout(() => {
        delete target.dataset.pointerActive;
        timers.delete(target);
      }, 180),
    );
  };
  root.addEventListener('pointermove', onMove as EventListener, {
    passive: true,
  });
  root.addEventListener('pointerdown', onDown as EventListener, {
    passive: true,
  });
  root.addEventListener('pointerup', onEnd as EventListener, {passive: true});
  root.addEventListener('pointercancel', onEnd as EventListener, {
    passive: true,
  });
  return {
    destroy: () => {
      root.removeEventListener('pointermove', onMove as EventListener);
      root.removeEventListener('pointerdown', onDown as EventListener);
      root.removeEventListener('pointerup', onEnd as EventListener);
      root.removeEventListener('pointercancel', onEnd as EventListener);
    },
  };
}

const tokenNumber = (root: Document, name: string): number =>
  Number.parseFloat(
    root.defaultView
      ?.getComputedStyle(root.documentElement)
      .getPropertyValue(name) ?? '',
  );
const tokenString = (root: Document, name: string): string =>
  root.defaultView
    ?.getComputedStyle(root.documentElement)
    .getPropertyValue(name)
    .trim() ?? '';

/** Build the reference 26-ring, scroll-linked guilloche behind a surface. */
export function createGuillocheController(
  root: ReclaimRoot,
  {host}: {host?: HTMLElement} = {},
): ReclaimController {
  let current = buildGuilloche(root, host);
  // Pages that swap their shell (htmx, client routers) take the host with
  // them. Rebuild into the new one rather than leaving the rings detached.
  const container = isDocument(root) ? root.documentElement : root;
  const observer =
    !host && typeof MutationObserver === 'function' && container
      ? new MutationObserver(() => {
          if (current.layer?.isConnected) {
            return;
          }
          const next = root.querySelector(
            '[data-reclaim-guilloche], .rc-app-shell, .rc-surface',
          );
          if (next || current.layer) {
            current.destroy();
            current = buildGuilloche(root);
          }
        })
      : null;
  observer?.observe(container, {childList: true, subtree: true});
  return {
    destroy() {
      observer?.disconnect();
      current.destroy();
    },
  };
}

function buildGuilloche(
  root: ReclaimRoot,
  host?: HTMLElement,
): ReclaimController & {layer?: HTMLElement} {
  const documentRoot = isDocument(root) ? root : root.ownerDocument;
  if (!documentRoot) {
    return {destroy() {}};
  }
  const target =
    host ||
    root.querySelector<HTMLElement>('[data-reclaim-guilloche]') ||
    root.querySelector<HTMLElement>('.rc-app-shell, .rc-surface');
  if (!target) {
    return {destroy() {}};
  }
  // One set of rings per host, even if a second controller starts.
  target
    .querySelectorAll(':scope > svg[data-reclaim-guilloche-rings]')
    .forEach(node => node.remove());
  const ownsHost = !target.matches?.('[data-reclaim-guilloche]');
  const layer = ownsHost ? documentRoot.createElement('div') : target;
  if (ownsHost) {
    layer.dataset.reclaimGuilloche = '';
    layer.setAttribute('aria-hidden', 'true');
    target.prepend(layer);
  }
  const value = (name: string) =>
    tokenNumber(documentRoot, `--rc-guilloche-${name}`);
  const count = value('count');
  const samples = value('samples');
  const dashLength = value('dash-length');
  if (
    !Number.isFinite(count) ||
    !Number.isFinite(samples) ||
    !Number.isFinite(dashLength)
  ) {
    return {
      layer,
      destroy() {
        if (ownsHost) {
          layer.remove();
        }
      },
    };
  }
  const svg = documentRoot.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('data-reclaim-guilloche-rings', '');
  svg.setAttribute(
    'viewBox',
    tokenString(documentRoot, '--rc-guilloche-view-box'),
  );
  Object.assign(svg.style, {
    width: tokenString(documentRoot, '--rc-guilloche-size'),
    height: tokenString(documentRoot, '--rc-guilloche-size'),
    overflow: 'visible',
    transformOrigin: 'center center',
  });
  const group = documentRoot.createElementNS('http://www.w3.org/2000/svg', 'g');
  svg.append(group);
  const layers: Array<{path: SVGPathElement; drift: number}> = [];
  for (let ring = 0; ring < count; ring += 1) {
    const path = documentRoot.createElementNS(
      'http://www.w3.org/2000/svg',
      'path',
    );
    let data = '';
    for (let sample = 0; sample <= samples; sample += 1) {
      const theta = (sample / samples) * Math.PI * 2;
      const radius =
        value('radius-base') +
        ring * value('radius-step') +
        value('wave-large') * Math.cos(value('wave-large-frequency') * theta) +
        value('wave-small') * Math.cos(value('wave-small-frequency') * theta);
      const angle = theta + ring * value('angle-step');
      data += `${sample === 0 ? 'M' : 'L'} ${(radius * Math.cos(angle)).toFixed(2)} ${(radius * Math.sin(angle)).toFixed(2)} `;
    }
    path.setAttribute('d', `${data}Z`);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-width', String(value('stroke-width')));
    path.style.strokeDasharray = String(dashLength);
    group.append(path);
    layers.push({path, drift: 1 + ring * value('ring-drift-step')});
  }
  layer.append(svg);
  let position = 0;
  let frame = 0;
  let lastY = documentRoot.defaultView?.scrollY || 0;
  const reduceMotion = documentRoot.defaultView?.matchMedia?.(
    '(prefers-reduced-motion: reduce)',
  );
  // The ink comes from the layer itself, so a nested theme root's color
  // applies, and it is re-read whenever the theme changes.
  const inkNow = () =>
    documentRoot.defaultView
      ?.getComputedStyle(layer)
      .getPropertyValue('--rc-color-surface-guilloche')
      .trim() || tokenString(documentRoot, '--rc-color-surface-guilloche');
  const paintInk = () => {
    const ink = inkNow();
    layers.forEach(({path}) => path.setAttribute('stroke', ink));
  };
  const paint = () => {
    frame = 0;
    paintInk();
    if (reduceMotion?.matches) {
      return;
    }
    svg.style.transform = `rotate(${position * value('rotation-per-position')}deg)`;
    layers.forEach(({path, drift}) => {
      const offset =
        (((position * value('dash-multiplier') * drift) % dashLength) +
          dashLength) %
        dashLength;
      path.style.strokeDashoffset = String(offset);
    });
  };
  const repaintInk = () =>
    documentRoot.defaultView?.requestAnimationFrame(paintInk);
  const themeObserver =
    typeof MutationObserver === 'function'
      ? new MutationObserver(records => {
          if (
            records.some(
              record =>
                record.attributeName === 'data-theme' ||
                record.target === documentRoot.documentElement,
            )
          ) {
            repaintInk();
          }
        })
      : null;
  themeObserver?.observe(documentRoot.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'class'],
    subtree: true,
  });
  documentRoot.addEventListener(THEME_CHANGE_EVENT, repaintInk);
  const bump = (delta: number) => {
    if (reduceMotion?.matches) {
      return;
    }
    position += delta;
    if (!frame) {
      frame = documentRoot.defaultView?.requestAnimationFrame(paint) || 0;
    }
  };
  const onWheel = (event: WheelEvent) => bump(event.deltaY);
  const onScroll = () => {
    const y = documentRoot.defaultView?.scrollY || 0;
    bump((y - lastY) * value('scroll-multiplier'));
    lastY = y;
  };
  const onMotionChange = () => {
    if (!reduceMotion?.matches) {
      paint();
    }
  };
  documentRoot.addEventListener('wheel', onWheel, {passive: true});
  documentRoot.addEventListener('scroll', onScroll, {
    passive: true,
    capture: true,
  });
  reduceMotion?.addEventListener?.('change', onMotionChange);
  paint();
  return {
    layer,
    destroy() {
      themeObserver?.disconnect();
      documentRoot.removeEventListener(THEME_CHANGE_EVENT, repaintInk);
      documentRoot.removeEventListener('wheel', onWheel);
      documentRoot.removeEventListener('scroll', onScroll, true);
      reduceMotion?.removeEventListener?.('change', onMotionChange);
      if (frame) {
        documentRoot.defaultView?.cancelAnimationFrame(frame);
      }
      if (ownsHost) {
        layer.remove();
      } else {
        svg.remove();
      }
    },
  };
}

/** Delay skeletons by 300ms and keep a shown state visible for at least 500ms. */
export function createLoadingController(root: ReclaimRoot): LoadingController {
  const documentRoot = isDocument(root) ? root : root.ownerDocument;
  type LoadingRecord = {
    shownAt: number;
    showTimer: ReturnType<typeof setTimeout> | null;
    hideTimer: ReturnType<typeof setTimeout> | null;
    minVisible: number;
  };
  const pending = new WeakMap<HTMLElement, LoadingRecord>();
  const timing = () => ({
    delay: milliseconds(tokenString(documentRoot, '--rc-loading-delay')),
    minVisible: milliseconds(
      tokenString(documentRoot, '--rc-loading-min-visible'),
    ),
  });
  const begin = (target: string | HTMLElement) => {
    const element =
      typeof target === 'string'
        ? root.querySelector<HTMLElement>(target)
        : target;
    if (!element) {
      return {complete() {}};
    }
    const {delay, minVisible} = timing();
    const record: LoadingRecord = {
      shownAt: 0,
      showTimer: null,
      hideTimer: null,
      minVisible,
    };
    record.showTimer = setTimeout(() => {
      record.shownAt = Date.now();
      element.dataset.loading = 'true';
      element.dispatchEvent(
        new CustomEvent('reclaim:loadshown', {bubbles: true}),
      );
    }, delay);
    pending.set(element, record);
    return {
      complete: () => {
        if (record.showTimer) {
          clearTimeout(record.showTimer);
        }
        const hide = () => {
          delete element.dataset.loading;
          element.dispatchEvent(
            new CustomEvent('reclaim:loadcomplete', {bubbles: true}),
          );
        };
        const remaining = record.shownAt
          ? Math.max(0, record.minVisible - (Date.now() - record.shownAt))
          : 0;
        record.hideTimer = setTimeout(hide, remaining);
        pending.delete(element);
      },
    };
  };
  return {
    begin,
    destroy: () => {
      /* timers remain scoped to their completed operations */
    },
  };
}

export interface ReclaimBehaviorOptions {
  /** Theme controller options, or `false` to manage the theme yourself (next-themes, a server, …). */
  theme?: ThemeControllerOptions | false;
  copy?: CopyControllerOptions | false;
  /** Guilloche options, or `false` for no rings. */
  guilloche?: {host?: HTMLElement} | false;
  dialog?: false;
  segment?: false;
  combobox?: false;
  expansion?: false;
  glow?: false;
  loading?: false;
}

const started = new WeakMap<object, ReclaimController>();

/**
 * Enhance semantic HTML. Calling this is optional; all controls remain usable
 * without JavaScript.
 *
 * Safe to call more than once: a second call on the same root returns the
 * running behaviors unchanged. Every controller delegates from `root` and
 * looks its targets up when it needs them, so content that htmx, a client
 * router or a framework swaps in is enhanced without calling this again. To
 * change options, `destroy()` the returned controller and call it again.
 */
export function initReclaimBehaviors(
  root: ReclaimRoot = document,
  options: ReclaimBehaviorOptions = {},
): ReclaimController {
  const running = started.get(root);
  if (running) {
    return running;
  }
  const controllers: ReclaimController[] = [];
  const add = (enabled: unknown, create: () => ReclaimController) => {
    if (enabled !== false) {
      controllers.push(create());
    }
  };
  add(options.theme, () =>
    createThemeController(root, options.theme || undefined),
  );
  add(options.dialog, () => createDialogController(root));
  add(options.copy, () =>
    createCopyController(root, options.copy || undefined),
  );
  add(options.segment, () => createSegmentController(root));
  add(options.combobox, () => createComboboxController(root));
  add(options.expansion, () => createExpansionController(root));
  add(options.glow, () => createGlowController(root));
  add(options.guilloche, () =>
    createGuillocheController(root, options.guilloche || undefined),
  );
  add(options.loading, () => createLoadingController(root));
  const controller: ReclaimController = {
    destroy: () => {
      if (started.get(root) === controller) {
        started.delete(root);
      }
      controllers.forEach(item => item.destroy());
    },
  };
  started.set(root, controller);
  return controller;
}
