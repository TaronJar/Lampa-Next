'use strict';

const { contextBridge } = require('electron');

const TITLE_BAR_HEIGHT = 32;

if (process.platform === 'win32') {
    function installDesktopLayout() {
        if (!document.documentElement) return;

        let style = document.getElementById('lampa-desktop-layout');

        if (!style) {
            style = document.createElement('style');
            style.id = 'lampa-desktop-layout';
            style.textContent = `
                html::before {
                    content: '';
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: ${TITLE_BAR_HEIGHT}px;
                    background: linear-gradient(90deg, #262829 0%, #303638 55%, #262829 100%);
                    z-index: 9999;
                    -webkit-app-region: drag;
                }

                html.lampa-desktop--fullscreen::before {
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

            document.documentElement.appendChild(style);
        }

        const isFullscreen = Boolean(document.fullscreenElement);

        if (document.body) {
            document.body.classList.toggle(
                'lampa-desktop--fullscreen',
                isFullscreen
            );
        }

        document.documentElement.classList.toggle(
            'lampa-desktop--fullscreen',
            isFullscreen
        );
    }

    installDesktopLayout();

    document.addEventListener('DOMContentLoaded', installDesktopLayout, { once: true });

    document.addEventListener('fullscreenchange', () => {
        installDesktopLayout();
    });
}

contextBridge.exposeInMainWorld('lampaDesktop', {
    isDesktop: true
});
