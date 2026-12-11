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
                icon: `<svg width="37" height="37" viewBox="0 0 37 37" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="31" height="29" rx="4" stroke="white" stroke-width="2.5"/><path d="M10 12h17M10 19h17M10 26h9" stroke="white" stroke-width="2.5" stroke-linecap="round"/><circle cx="27" cy="26" r="2" fill="white"/></svg>`
            },
            field: {
                name: 'TorrServer GST',
                description: 'Настройки TorrServer GST.'
            }
        })
    }

    // Вложенные разделы Lampa Next. Они не регистрируются как пункты главного меню.
    const folderIcon = `<svg width="37" height="37" viewBox="0 0 37 37" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="31" height="29" rx="4" stroke="white" stroke-width="2.5"/><path d="M10 12h17M10 19h17M10 26h9" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`

    ;['content', 'security'].forEach(section => {
        Lampa.SettingsApi.addParam({
            component,
            param: {
                name: 'lampa_next_' + section,
                type: 'button',
                layout: 'folder',
                icon: folderIcon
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
