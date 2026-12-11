let component = 'lampa_next'

const icon = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="1" y="1" width="22" height="22" rx="3.2" stroke="white" stroke-width="1.8"/>
    <path d="M6 17.5V6.5L18 17.5V6.5" stroke="white" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`

function init(){
    Lampa.SettingsApi.addComponent({
        component,
        icon,
        first: true,
        name: 'Lampa Next'
    })


    // TorrServer GST открывается вложенным разделом из настроек Lampa Next.
    if (window.lampaDesktop && window.lampaDesktop.platform === 'win32' && window.lampaDesktop.arch === 'x64') {
        Lampa.SettingsApi.addParam({
            component,
            param: {
                name: 'lampa_next_torrserver_gst',
                type: 'button',
                layout: 'folder',
                icon: `<svg width="37" height="37" viewBox="0 0 37 37" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="5" y="5" width="27" height="8" rx="2.5" stroke="white" stroke-width="2.3"/><rect x="5" y="15" width="27" height="8" rx="2.5" stroke="white" stroke-width="2.3"/><rect x="5" y="25" width="27" height="7" rx="2.5" stroke="white" stroke-width="2.3"/><path d="M10 9h7M10 19h7M10 28.5h7" stroke="white" stroke-width="2.1" stroke-linecap="round"/><circle cx="27" cy="9" r="1.4" fill="white"/><circle cx="27" cy="19" r="1.4" fill="white"/><circle cx="27" cy="28.5" r="1.4" fill="white"/></svg>`
            },
            field: {
                name: 'TorrServer GST',
                description: 'Настройки TorrServer GST.'
            }
        })
    }

    // Вложенные разделы Lampa Next. Они не регистрируются как пункты главного меню.
    const sectionIcons = {
        content: `<svg width="37" height="37" viewBox="0 0 37 37" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="7" y="4" width="23" height="29" rx="3" stroke="white" stroke-width="2.3"/><path d="M12 11h13M12 17h13M12 23h13M12 28h8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`,
        security: `<svg width="37" height="37" viewBox="0 0 37 37" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18.5 4.5c-7.1 0-12.5 5.5-12.5 12.2 0 4.1 2 7.4 5.2 9.5v4.3c0 1.1.9 2 2 2h10.6c1.1 0 2-.9 2-2v-4.3c3.2-2.1 5.2-5.4 5.2-9.5C31 10 25.6 4.5 18.5 4.5Z" stroke="white" stroke-width="2.3" stroke-linejoin="round"/><path d="M13.5 17.5v2M23.5 17.5v2M14 25h9M16 25l-1.5 3M21 25l1.5 3" stroke="white" stroke-width="2.3" stroke-linecap="round"/><path d="M9 9 6.5 6.5M28 9l2.5-2.5" stroke="white" stroke-width="2.1" stroke-linecap="round"/></svg>`
    }

    ;['content', 'security'].forEach(section => {
        Lampa.SettingsApi.addParam({
            component,
            param: {
                name: 'lampa_next_' + section,
                type: 'button',
                layout: 'folder',
                icon: sectionIcons[section]
            },
            field: {
                name: section === 'content' ? 'Контент' : 'Безопасность',
                description: section === 'content'
                    ? 'Управление отображением отдельных категорий контента.'
                    : 'Настройки защиты и фильтрации сторонних плагинов.'
            }
        })
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_content',
        param: {
            name: 'lampa_next_content_title',
            type: 'title'
        },
        field: {
            name: 'Контент'
        }
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_security',
        param: {
            name: 'lampa_next_security_title',
            type: 'title'
        },
        field: {
            name: 'Безопасность'
        }
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_content',
        param: {
            name: 'lampa_next_show_adult',
            type: 'trigger',
            default: false
        },
        field: {
            name: 'Показывать контент 18+',
            description: 'Включая этот параметр, вы подтверждаете, что достигли 18 лет и самостоятельно несёте ответственность за просмотр данного контента.'
        }
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_content',
        param: {
            name: 'lampa_next_disable_lgbt',
            type: 'trigger',
            default: false
        },
        field: {
            name: 'Показывать ЛГБТ-контент',
            description: 'Включая этот параметр, вы самостоятельно несёте ответственность за просмотр и отображение данного контента.'
        }
    })

    Lampa.SettingsApi.addParam({
        component: 'lampa_next_security',
        param: {
            name: 'lampa_next_disable_blacklist',
            type: 'trigger',
            default: false
        },
        field: {
            name: 'Отключить чёрные списки',
            description: 'Включая этот параметр, вы самостоятельно несёте ответственность за использование сторонних плагинов и возможные последствия.'
        }
    })
}

init()
