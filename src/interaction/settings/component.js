import Template from '../../interaction/template'
import Controller from '../../core/controller.js'
import Scroll from '../../interaction/scroll'
import Params from '../settings/params'
import Platform from '../../core/platform.js'
import Api from './api'
import Storage from '../../core/storage/storage'
import Lang from '../../core/lang'

function Component(name, component_params = {}){
    let scrl = new Scroll({mask: true, over:true, step: 200})
    let comp = Template.get('settings_'+name)
    let last
    let managerStatus = null
    let managerBusy = false

    scrl.addSwipeDown(()=>{
        Controller.back()
    })

    /**
     * Обновить скролл
     */
    function updateScroll(){
        comp.find('.selector').unbind('hover:focus').on('hover:focus',(e)=>{
            last = e.target
    
            scrl.update($(e.target),true)
        }).unbind('hover:hover hover:touch').on('hover:hover hover:touch',(e)=>{
            last = e.target
        })
    }

    function updateTorrServerManager(status, message) {
        if (!comp) return

        if (!status) {
            if (message) comp.find('.torrserver-gst-manager__status').text(message)
            return
        }

        managerStatus = status

        let state = status.serverType === 'managed-gst'
            ? Lang.translate('settings_server_gst_state_managed')
            : status.serverType === 'external-gst'
                ? Lang.translate('settings_server_gst_state_external')
                : status.serverType === 'ordinary'
                    ? Lang.translate('settings_server_gst_state_ordinary')
                    : status.serverType === 'other'
                        ? Lang.translate('settings_server_gst_state_conflict')
                        : !status.installed
                            ? Lang.translate('settings_server_gst_state_missing')
                            : Lang.translate('settings_server_gst_state_stopped')

        let details = Lang.translate('settings_server_gst_state') + ': ' + state
        const detectedVersion = status.serverVersion || status.version
        if (detectedVersion) details += ' · ' + Lang.translate('settings_server_gst_version') + ': ' + detectedVersion
        if (message) details += ' · ' + message

        let updates = ''
        if (status.updateError) {
            updates = Lang.translate('settings_server_gst_update_check_failed') + ': ' + status.updateError
        }
        else if (status.updateAvailable) {
            updates = Lang.translate('settings_server_gst_update_available') + ': ' + status.latestVersion
        }
        else if (status.latestVersion) {
            updates = Lang.translate('settings_server_gst_latest') + ': ' + status.latestVersion
        }

        comp.find('.torrserver-gst-manager__status').text(details)
        comp.find('.torrserver-gst-manager__updates').text(updates).toggleClass('hide', !updates)
        comp.find('[data-name="torrserver_gst_install"]').toggleClass('hide', status.installed || status.serverType !== 'none')
        comp.find('[data-name="torrserver_gst_start"]').toggleClass('hide', !status.installed || status.serverType !== 'none')
        comp.find('[data-name="torrserver_gst_stop"]').toggleClass('hide', !status.installed || !status.running || !status.managedProcess)
        comp.find('[data-name="torrserver_gst_restart"]').toggleClass('hide', !status.installed || !status.managedProcess)
        comp.find('[data-name="torrserver_gst_update"]').toggleClass('hide', !status.installed || !status.updateAvailable || status.serverType !== 'none')
        comp.find('[data-name="torrserver_gst_autostart"]').toggleClass('hide', !status.installed)
        comp.find('[data-name="torrserver_gst_connect"]').toggleClass('hide', !status.gstAvailable)
        comp.find('[data-name="torrserver_gst_folder"]').toggleClass('hide', !status.installed)
        comp.find('[data-name="torrserver_gst_logs"]').toggleClass('hide', !status.installed)
        comp.find('[data-name="torrserver_gst_uninstall"]').toggleClass('hide', !status.installed)

        comp.find('[data-name="torrserver_gst_autostart"] .settings-param__name')
            .text(Lang.translate(status.autoStart ? 'settings_server_gst_autostart_enabled' : 'settings_server_gst_autostart_disabled'))
    }

    function connectLocalTorrServer() {
        const localUrl = 'http://127.0.0.1:8090'
        const one = Storage.get('torrserver_url', '')
        const two = Storage.get('torrserver_url_two', '')
        const isLocal = value => /^https?:\/\/(127\.0\.0\.1|localhost)(:8090)?\/?$/i.test(value || '')

        let target = ''

        if (!one || isLocal(one)) {
            Storage.set('torrserver_url', localUrl)
            target = 'one'
        }
        else if (!two || isLocal(two)) {
            Storage.set('torrserver_url_two', localUrl)
            target = 'two'
        }

        if (!target) {
            return 'Оба адреса TorrServer уже заняты. Освободите один адрес, чтобы подключить локальный сервер.'
        }

        Storage.set('torrserver_use_link', target)
        Storage.set('torrserver_gts', true)

        return 'Локальный TorrServer подключён, транскодирование включено.'
    }

    async function refreshTorrServerManager(message) {
        if (!window.lampaDesktop || !window.lampaDesktop.torrServerStatus) return

        try {
            const status = await window.lampaDesktop.torrServerStatus()
            updateTorrServerManager(status, message)

            if (status.installed && window.lampaDesktop.torrServerCheckUpdates) {
                const updates = await window.lampaDesktop.torrServerCheckUpdates()
                updateTorrServerManager({ ...status, ...updates }, message)
            }
        }
        catch (error) {
            updateTorrServerManager(managerStatus, error.message || 'Не удалось получить состояние менеджера.')
        }
    }

    async function runTorrServerManagerAction(name) {
        if (managerBusy || !window.lampaDesktop) return
        managerBusy = true

        try {
            let result
            let message = ''

            if (name === 'torrserver_gst_install') result = await window.lampaDesktop.torrServerInstall()
            else if (name === 'torrserver_gst_start') result = await window.lampaDesktop.torrServerStart()
            else if (name === 'torrserver_gst_stop') result = await window.lampaDesktop.torrServerStop()
            else if (name === 'torrserver_gst_restart') result = await window.lampaDesktop.torrServerRestart()
            else if (name === 'torrserver_gst_check') result = await window.lampaDesktop.torrServerStatus()
            else if (name === 'torrserver_gst_update') result = await window.lampaDesktop.torrServerInstall()
            else if (name === 'torrserver_gst_autostart') result = await window.lampaDesktop.torrServerAutoStart(!managerStatus?.autoStart)
            else if (name === 'torrserver_gst_connect') {
                message = connectLocalTorrServer()
                result = await window.lampaDesktop.torrServerStatus()
            }
            else if (name === 'torrserver_gst_folder') result = await window.lampaDesktop.torrServerOpenFolder()
            else if (name === 'torrserver_gst_logs') result = await window.lampaDesktop.torrServerOpenLogs()
            else if (name === 'torrserver_gst_uninstall') result = await window.lampaDesktop.torrServerUninstall()

            if (result && typeof result.installed === 'boolean') {
                if (result.gstAvailable && (name === 'torrserver_gst_install' || name === 'torrserver_gst_update' || name === 'torrserver_gst_start')) {
                    message = connectLocalTorrServer()
                }
                updateTorrServerManager(result, message)
            }
            else {
                await refreshTorrServerManager(message)
            }
        }
        catch (error) {
            await refreshTorrServerManager(error.message || 'Операция не выполнена.')
        }
        finally {
            managerBusy = false
        }
    }

    function onManagerButton(event) {
        if (event && typeof event.name === 'string' && event.name.indexOf('torrserver_gst_') === 0) {
            runTorrServerManagerAction(event.name)
        }
    }

    /**
     * Билдим все события
     */
    function buildEvents(){
        if(!Platform.is('electron') || !window.lampaDesktop || window.lampaDesktop.platform !== 'win32' || window.lampaDesktop.arch !== 'x64') comp.find('.is--electron').remove()

        if(!Platform.is('android')){
            comp.find('.is--android').remove()
        }
        
        if(!Platform.any()){
            comp.find('.is--player').remove()
        }

        if(!Platform.is('apple') && !Platform.is('apple_tv') && !Platform.macOS()){
            comp.find('.is--infuse').remove()
        }

        if(!Platform.desktop() || Platform.macOS()){
            comp.find('.is--nw').remove()
        }

        if(!(Platform.is('android') || Platform.is('browser') || Platform.is('apple_tv') || Platform.desktop())){
            comp.find('.is--sound').remove()
        }

        if(!Platform.screen('tv')){
            comp.find('.is--tv').remove()
        }

        if(!window.lampa_settings.lang_use) comp.find('[data-name="light_version"]').prev().remove()

        scrl.render().find('.scroll__content').addClass('layer--wheight').data('mheight',$('.settings__head'))
        scrl.render().css('max-height', window.innerWidth <= 480 ? window.innerHeight * 0.6 : 'unset')

        Params.bind(comp.find('.selector'), comp)

        Params.listener.follow('button', onManagerButton)

        if(Platform.is('electron') && window.lampaDesktop && window.lampaDesktop.platform === 'win32' && window.lampaDesktop.arch === 'x64') refreshTorrServerManager()

        Params.listener.follow('update_scroll',updateScroll)

        Params.listener.follow('update_scroll_position',()=>{
            if(last) scrl.update(last,true)
        })

        updateScroll()
    }

    /**
     * Добавляем пользовательские параметры
     */
    function addParams(){
        let params = Api.getParam(name)

        if(params){
            params.forEach(data=>{
                let item;

                if(data.param.type == 'select'){
                    item = $(`<div class="settings-param selector" data-type="select" data-name="${data.param.name}">
                        <div class="settings-param__name">${data.field.name}</div>
                        <div class="settings-param__value"></div>
                    </div>`)
                }
                if(data.param.type == 'trigger'){
                    item = $(`<div class="settings-param selector" data-type="toggle" data-name="${data.param.name}">
                        <div class="settings-param__name">${data.field.name}</div>
                        <div class="settings-param__value"></div>
                    </div>`)
                }
                if(data.param.type == 'input'){
                    item = $(`<div class="settings-param selector" data-type="input" data-name="${data.param.name}" placeholder="${data.param.placeholder}">
                        <div class="settings-param__name">${data.field.name}</div>
                        <div class="settings-param__value"></div>
                    </div>`)
                }
                if(data.param.type == 'title'){
                    item = $(`<div class="settings-param-title"><span>${data.field.name}</span></div>`)
                }
                if(data.param.type == 'static'){
                    item = $(`<div class="settings-param selector" data-static="true">
                        <div class="settings-param__name">${data.field.name}</div>
                    </div>`)
                }
                if(data.param.type == 'button'){
                    item = $(`<div class="settings-param selector settings-param--button" data-name="${data.param.name}" data-static="true" data-type="button">
                        <div class="settings-param__name">${data.field.name}</div>
                    </div>`)
                }

                if(item){
                    if(data.field.description) item.append(`<div class="settings-param__descr">${data.field.description}</div>`)

                    if(typeof data.onRender == 'function') data.onRender(item)
                    if(typeof data.onChange == 'function') item.data('onChange', data.onChange)

                    comp.append(item)
                } 
            })
        }
    }
    
    /**
     * Стартуем
     */
    function start(){
        addParams()

        buildEvents()

        if(typeof component_params.last_index !== 'undefined' && component_params.last_index > 0) last = comp.find('.selector').eq(component_params.last_index)[0]

        Controller.add('settings_component',{
            toggle: ()=>{
                Controller.collectionSet(comp)
                Controller.collectionFocus(last,comp)
            },
            up: ()=>{
                Navigator.move('up')
            },
            down: ()=>{
                Navigator.move('down')
            },
            back: ()=>{
                scrl.destroy()
    
                comp.remove()
    
                Params.listener.remove('update_scroll',updateScroll)
                Params.listener.remove('button', onManagerButton)

                if(component_params.onBack) component_params.onBack()
                else Controller.toggle('settings')
            }
        })
    }

    start()

    /**
     * Уничтожить
     */
    this.destroy = ()=>{
        scrl.destroy()

        comp.remove()

        comp = null

        Params.listener.remove('update_scroll',updateScroll)
        Params.listener.remove('button', onManagerButton)
    }

    /**
     * Рендер
     * @returns {object}
     */
    this.render = ()=>{
        scrl.append(comp)
        
        return scrl.render()
    }
}

export default Component