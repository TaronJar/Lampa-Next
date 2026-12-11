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
            },
            field: {
                name: 'TorrServer GST',
                description: 'Настройки TorrServer GST.'
            }
        })
    }

    // Вложенные разделы Lampa Next. Они не регистрируются как пункты главного меню.
    const sections = ['content', 'security', 'interface']
    if (window.lampaDesktop && window.lampaDesktop.platform === 'win32' && window.lampaDesktop.arch === 'x64') sections.push('updates')

    sections.forEach(section => {
        const sections = {
            content: {
                name: 'Контент',
                description: 'Управление цензурой и отображением контента.'
            },
            security: {
                name: 'Безопасность',
                description: 'Настройки защиты и фильтрации сторонних плагинов.'
            },
            interface: {
                name: 'Интерфейс',
                description: 'Раздел для будущих улучшений внешнего вида и элементов управления.'
            },
            updates: {
                name: 'Обновления',
                description: 'Текущая версия приложения и проверка обновлений.'
            }
        }

        Lampa.SettingsApi.addParam({
            component,
            param: {
                name: 'lampa_next_' + section,
                type: 'button',
                layout: 'folder'
            },
            field: sections[section]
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
