let component = 'lampa_next'

const icon = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M1.5 1.5h21v21h-21z" stroke="white" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M6.5 17V7L17.5 17V7" stroke="white" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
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
            name: 'Отключить блокировку ЛГБТ-контента'
        }
    })
}

init()
