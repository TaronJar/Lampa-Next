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

    Lampa.SettingsApi.addParam({
        component,
        param: {
            name: 'lampa_next_disable_lgbt',
            type: 'trigger',
            default: false
        },
        field: {
            name: '<svg viewBox="0 0 18 12" width="10" height="7" aria-hidden="true" style="display:inline-block!important;width:10px!important;height:7px!important;max-width:10px!important;vertical-align:1px;margin-right:4px;flex:none"><path d="M1 11a8 8 0 0 1 16 0M4 11a5 5 0 0 1 10 0M7 11a2 2 0 0 1 4 0" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>Показывать ЛГБТ-контент',
            description: 'Включая этот параметр, вы самостоятельно несёте ответственность за просмотр и отображение данного контента.'
        }
    })
}

init()
