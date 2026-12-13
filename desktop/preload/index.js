'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const TITLE_BAR_HEIGHT = 32;
const WINDOW_CONTROLS_WIDTH = 138;

const desktopApi = {
    isDesktop: true,
    platform: process.platform,
    arch: process.arch,
    selectExternalPlayer: () => ipcRenderer.invoke('lampa-desktop:select-external-player'),
    playExternal: (url, fileName) => ipcRenderer.invoke('lampa-desktop:play-external', url, fileName),
    torrServerStatus: () => ipcRenderer.invoke('lampa-desktop:torrserver-status'),
    torrServerInstallProgress: () => ipcRenderer.invoke('lampa-desktop:torrserver-install-progress-state'),
    torrServerCheckUpdates: () => ipcRenderer.invoke('lampa-desktop:torrserver-check-updates'),
    torrServerInstall: () => ipcRenderer.invoke('lampa-desktop:torrserver-install'),
    onTorrServerInstallProgress: (callback) => {
        if (typeof callback !== 'function') return () => {};

        const listener = (_event, progress) => callback(progress);
        ipcRenderer.on('lampa-desktop:torrserver-install-progress', listener);

        return () => ipcRenderer.removeListener('lampa-desktop:torrserver-install-progress', listener);
    },
    torrServerStart: () => ipcRenderer.invoke('lampa-desktop:torrserver-start'),
    torrServerStop: () => ipcRenderer.invoke('lampa-desktop:torrserver-stop'),
    torrServerRestart: () => ipcRenderer.invoke('lampa-desktop:torrserver-restart'),
    torrServerAutoStart: (enabled) => ipcRenderer.invoke('lampa-desktop:torrserver-autostart', enabled),
    torrServerOpenFolder: () => ipcRenderer.invoke('lampa-desktop:torrserver-open-folder'),
    torrServerOpenLogs: () => ipcRenderer.invoke('lampa-desktop:torrserver-open-logs'),
    torrServerUninstall: () => ipcRenderer.invoke('lampa-desktop:torrserver-uninstall'),
    minimize: () => ipcRenderer.invoke('lampa-desktop:window-control', 'minimize'),
    toggleMaximize: () => ipcRenderer.invoke('lampa-desktop:window-control', 'toggle-maximize'),
    close: () => ipcRenderer.invoke('lampa-desktop:window-control', 'close'),
    isMaximized: () => ipcRenderer.invoke('lampa-desktop:window-control', 'is-maximized'),
    appUpdaterState: () => ipcRenderer.invoke('lampa-desktop:app-updater-state'),
    appUpdaterCheck: () => ipcRenderer.invoke('lampa-desktop:app-updater-check'),
    appUpdaterDownload: () => ipcRenderer.invoke('lampa-desktop:app-updater-download'),
    appUpdaterSetAutoDownload: (enabled) => ipcRenderer.invoke('lampa-desktop:app-updater-auto-download', enabled === true),
    appUpdaterInstall: () => ipcRenderer.invoke('lampa-desktop:app-updater-install'),
    onAppUpdateAvailable: (callback) => {
        if (typeof callback !== 'function') return () => {};

        const listener = (_event, info) => callback(info);
        ipcRenderer.on('lampa-desktop:app-update-available', listener);

        return () => ipcRenderer.removeListener('lampa-desktop:app-update-available', listener);
    },
    onAppUpdaterState: (callback) => {
        if (typeof callback !== 'function') return () => {};

        const listener = (_event, state) => callback(state);
        ipcRenderer.on('lampa-desktop:app-updater-state', listener);

        return () => ipcRenderer.removeListener('lampa-desktop:app-updater-state', listener);
    },
    onMaximizeChange: (callback) => {
        if (typeof callback !== 'function') return () => {};

        const listener = (_event, isMaximized) => callback(Boolean(isMaximized));
        ipcRenderer.on('lampa-desktop:maximized', listener);

        return () => {
            ipcRenderer.removeListener('lampa-desktop:maximized', listener);
        };
    }
};

contextBridge.exposeInMainWorld('lampaDesktop', desktopApi);

if (process.platform === 'win32') {
    const ICONS = {
        minimize: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6h8" /></svg>',
        maximize: '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="2" width="8" height="8" rx="1.25" /></svg>',
        restore: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5h4a1 1 0 0 1 1 1v4M3.5 4.5h4a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" /></svg>',
        close: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 2.5 7 7m0-7-7 7" /></svg>'
    };

    let updateToastTimer = null;
    let lastToastVersion = '';

    function showUpdateToast(info) {
        const version = info && typeof info.version === 'string' ? info.version : '';
        if (!version || version === lastToastVersion) return;
        lastToastVersion = version;

        const show = () => {
            if (!document.documentElement) return;

            let toast = document.getElementById('lampa-desktop-update-toast');
            if (!toast) {
                toast = document.createElement('div');
                toast.id = 'lampa-desktop-update-toast';
                toast.className = 'lampa-desktop-update-toast';
                toast.setAttribute('role', 'status');
                toast.setAttribute('aria-live', 'polite');

                const title = document.createElement('span');
                title.className = 'lampa-desktop-update-toast__title';
                title.textContent = 'Обновление загружено';

                const detail = document.createElement('span');
                detail.className = 'lampa-desktop-update-toast__version';
                detail.dataset.role = 'version';

                toast.appendChild(title);
                toast.appendChild(detail);
                document.documentElement.appendChild(toast);
            }

            toast.querySelector('[data-role="version"]').textContent = 'Lampa Next ' + version + '. Перезапустите приложение, чтобы установить обновление.';
            toast.classList.remove('is-visible');
            requestAnimationFrame(() => toast.classList.add('is-visible'));

            clearTimeout(updateToastTimer);
            updateToastTimer = setTimeout(() => {
                toast.classList.remove('is-visible');
            }, 6500);
        };

        if (document.documentElement && document.body) show();
        else document.addEventListener('DOMContentLoaded', show, { once: true });
    }

    ipcRenderer.on('lampa-desktop:app-updater-state', (_event, state) => {
        if (state && state.status === 'downloaded' && state.availableVersion) {
            showUpdateToast({ version: state.availableVersion });
        }
    });

    function installDesktopLayout() {
        const root = document.documentElement;
        if (!root) return;
        root.classList.add('lampa-desktop');

        let style = document.getElementById('lampa-desktop-layout');

        if (!style) {
            style = document.createElement('style');
            style.id = 'lampa-desktop-layout';
            style.textContent = `
                .lampa-desktop-update-toast {
                    position: fixed;
                    top: 48px;
                    right: 18px;
                    z-index: 100000;
                    width: min(340px, calc(100vw - 36px));
                    box-sizing: border-box;
                    padding: 1em 1.2em;
                    border: 0;
                    border-radius: .3em;
                    color: #fff;
                    background: #262829;
                    background: rgba(70, 70, 70, .3);
                    -webkit-backdrop-filter: blur(1.6em);
                    backdrop-filter: blur(1.6em);
                    font: 13px/1.4 "SegoeUI", sans-serif;
                    opacity: 0;
                    visibility: hidden;
                    transform: translate3d(12px, -5px, 0);
                    transition: opacity 180ms ease, transform 180ms ease, visibility 180ms ease;
                    pointer-events: none;
                }

                .lampa-desktop-update-toast.is-visible {
                    opacity: 1;
                    visibility: visible;
                    transform: translate3d(0, 0, 0);
                }

                .lampa-desktop-update-toast__title {
                    display: block;
                    margin-bottom: .2em;
                    font-weight: 400;
                }

                .lampa-desktop-update-toast__version {
                    color: #d8c39a;
                }

                @media (prefers-reduced-motion: reduce) {
                    .lampa-desktop-update-toast {
                        transition: none;
                        transform: none;
                    }
                }

                .lampa-desktop-titlebar {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: ${TITLE_BAR_HEIGHT}px;
                    display: flex;
                    align-items: stretch;
                    justify-content: flex-end;
                    background: var(--lampa-desktop-titlebar-color, #1d1f20);
                    -webkit-backdrop-filter: none;
                    backdrop-filter: none;
                    z-index: 99999;
                    -webkit-app-region: drag;
                    user-select: none;
                }

                .lampa-desktop-titlebar-controls {
                    display: flex;
                    flex: 0 0 ${WINDOW_CONTROLS_WIDTH}px;
                    width: ${WINDOW_CONTROLS_WIDTH}px;
                    height: 100%;
                    -webkit-app-region: no-drag;
                }

                .lampa-desktop-titlebar-button {
                    position: relative;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex: 1 1 0;
                    min-width: 0;
                    height: 100%;
                    margin: 0;
                    padding: 0;
                    border: 0;
                    border-radius: 0;
                    outline: none;
                    color: #f2f2f2;
                    background: transparent;
                    cursor: default;
                    -webkit-app-region: no-drag;
                }

                html:not(.lampa-desktop--keyboard-nav) .lampa-desktop-titlebar-button:hover {
                    background: transparent;
                }

                .lampa-desktop-titlebar-button:active {
                    background: transparent;
                }

                html.lampa-desktop--keyboard-nav .lampa-desktop-titlebar-button:hover,
                html.lampa-desktop--keyboard-nav .lampa-desktop-titlebar-button:active {
                    background: transparent;
                }

                .lampa-desktop-titlebar-button::after {
                    content: attr(data-tooltip);
                    position: absolute;
                    top: calc(100% + 8px);
                    left: 50%;
                    z-index: 100001;
                    padding: 7px 10px;
                    border: 1px solid rgba(0, 0, 0, 0.08);
                    border-radius: 7px;
                    color: #000;
                    background: #fff;
                    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
                    font: 12px/1.2 "SegoeUI", sans-serif;
                    letter-spacing: 0;
                    white-space: nowrap;
                    pointer-events: none;
                    opacity: 0;
                    visibility: hidden;
                    transform: translate(-50%, -3px);
                    transition: opacity 120ms ease, transform 120ms ease, visibility 120ms ease;
                }

                html:not(.lampa-desktop--keyboard-nav) .lampa-desktop-titlebar-button:hover::after {
                    opacity: 1;
                    visibility: visible;
                    transform: translate(-50%, 0);
                    transition-delay: 350ms;
                }

                .lampa-desktop-titlebar-button:last-child::after {
                    left: auto;
                    right: 8px;
                    transform: translateY(-3px);
                }

                html:not(.lampa-desktop--keyboard-nav) .lampa-desktop-titlebar-button:last-child:hover::after {
                    transform: translateY(0);
                }

                .lampa-desktop-titlebar-button:focus {
                    outline: none;
                }

                .lampa-desktop-titlebar-button:focus-visible {
                    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.18);
                }

                html.lampa-desktop--keyboard-nav .lampa-desktop-titlebar-button:focus-visible {
                    box-shadow: none;
                }

                .lampa-desktop-titlebar-button svg {
                    display: block;
                    width: 14px;
                    height: 14px;
                    fill: none;
                    stroke: currentColor;
                    stroke-width: 1.25;
                    stroke-linecap: round;
                    stroke-linejoin: round;
                    pointer-events: none;
                    transform: scale(1);
                    transition: transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
                }

                html:not(.lampa-desktop--keyboard-nav) .lampa-desktop-titlebar-button:hover svg {
                    transform: scale(1.16);
                }

                html.lampa-desktop--keyboard-nav .lampa-desktop-titlebar-button:hover svg,
                html.lampa-desktop--keyboard-nav .lampa-desktop-titlebar-button:active svg {
                    transform: scale(1);
                }

                .lampa-desktop-titlebar-button:active svg {
                    transform: scale(0.92);
                    transition-duration: 80ms;
                }

                @media (prefers-reduced-motion: reduce) {
                    .lampa-desktop-titlebar-button svg {
                        transition: none;
                    }
                }

                .lampa-desktop-titlebar-button--close svg {
                    width: 15px;
                    height: 15px;
                    stroke-width: 1.3;
                }

                html.lampa-desktop--fullscreen .lampa-desktop-titlebar {
                    display: none;
                }

                body {
                    top: 0 !important;
                    height: calc(100% - ${TITLE_BAR_HEIGHT}px) !important;
                    transform: translateY(${TITLE_BAR_HEIGHT}px) !important;
                }

                body.lampa-desktop--fullscreen {
                    top: 0 !important;
                    height: 100% !important;
                    transform: none !important;
                }
            `;

            root.appendChild(style);
        }

        let titlebar = document.getElementById('lampa-desktop-titlebar');

        if (!titlebar) {
            titlebar = document.createElement('div');
            titlebar.id = 'lampa-desktop-titlebar';
            titlebar.className = 'lampa-desktop-titlebar';
            titlebar.setAttribute('aria-label', 'Панель заголовка окна');

            const controls = document.createElement('div');
            controls.className = 'lampa-desktop-titlebar-controls';

            const createButton = (action, label, icon, extraClass = '') => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'lampa-desktop-titlebar-button' + extraClass;
                button.setAttribute('aria-label', label);
                button.dataset.tooltip = label;
                button.innerHTML = icon;
                button.addEventListener('click', () => {
                    if (action === 'minimize') desktopApi.minimize();
                    if (action === 'toggle-maximize') desktopApi.toggleMaximize();
                    if (action === 'close') desktopApi.close();
                });
                return button;
            };

            controls.appendChild(createButton('minimize', 'Свернуть', ICONS.minimize));
            const maximizeButton = createButton('toggle-maximize', 'Развернуть', ICONS.maximize);
            maximizeButton.id = 'lampa-desktop-maximize';
            controls.appendChild(maximizeButton);
            controls.appendChild(createButton('close', 'Закрыть', ICONS.close, ' lampa-desktop-titlebar-button--close'));

            titlebar.appendChild(controls);
            root.appendChild(titlebar);

            titlebar.addEventListener('dblclick', (event) => {
                if (event.target === titlebar) desktopApi.toggleMaximize();
            });

            const updateMaximizeIcon = (isMaximized) => {
                maximizeButton.innerHTML = isMaximized ? ICONS.restore : ICONS.maximize;
                const label = isMaximized ? 'Восстановить' : 'Развернуть';
                maximizeButton.setAttribute('aria-label', label);
                maximizeButton.dataset.tooltip = label;
            };

            desktopApi.isMaximized().then(updateMaximizeIcon).catch(() => {});
            desktopApi.onMaximizeChange(updateMaximizeIcon);
        }

        const isFullscreen = Boolean(document.fullscreenElement);

        if (document.body) {
            document.body.classList.toggle('lampa-desktop--fullscreen', isFullscreen);
        }

        root.classList.toggle('lampa-desktop--fullscreen', isFullscreen);
    }

    desktopApi.onAppUpdateAvailable(showUpdateToast);

    installDesktopLayout();

    document.addEventListener('DOMContentLoaded', installDesktopLayout, { once: true });
    document.addEventListener('fullscreenchange', installDesktopLayout);

    const keyboardNavigationKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];

    document.addEventListener('keydown', (event) => {
        if (keyboardNavigationKeys.includes(event.key)) {
            document.documentElement.classList.add('lampa-desktop--keyboard-nav');
        }
    }, true);

    const restorePointerHover = () => {
        document.documentElement.classList.remove('lampa-desktop--keyboard-nav');

        const activeElement = document.activeElement;
        if (activeElement && activeElement.matches('.lampa-desktop-titlebar-button')) {
            activeElement.blur();
        }
    };

    document.addEventListener('pointermove', restorePointerHover, true);
    document.addEventListener('pointerdown', restorePointerHover, true);
}
