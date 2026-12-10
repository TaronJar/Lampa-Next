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

        if (document.body) {
            document.body.classList.toggle(
                'lampa-desktop--fullscreen',
                Boolean(document.fullscreenElement)
            );
        }
    }

    installDesktopLayout();

    document.addEventListener('DOMContentLoaded', installDesktopLayout, { once: true });

    document.addEventListener('fullscreenchange', () => {
        if (!document.body) return;

        document.body.classList.toggle(
            'lampa-desktop--fullscreen',
            Boolean(document.fullscreenElement)
        );
    });
}

contextBridge.exposeInMainWorld('lampaDesktop', {
    isDesktop: true
});
