let component = 'lampa_next'

const icon = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M2 2h20v20H2z" stroke="white" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M5 18V6l14 12V6" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`

function init(){
    Lampa.SettingsApi.addComponent({
        component,
        icon,
        first: true,
        name: 'Lampa Next'
    })
}

init()
