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

    const TORRSERVER_LOCAL_URL = 'http://127.0.0.1:8090'
    const TORRSERVER_CONNECTION_BACKUP = 'lampa_next_torrserver_connection_backup'

    function syncTorrServerConnection(running) {
        const backup = Storage.get(TORRSERVER_CONNECTION_BACKUP)

        if (running) {
            const activeUrl = Storage.get('torrserver_use_link') === 'two'
                ? (Storage.get('torrserver_url_two') || Storage.get('torrserver_url'))
                : (Storage.get('torrserver_url') || Storage.get('torrserver_url_two'))
            const normalizedActiveUrl = String(activeUrl || '').replace(/\/+$/, '')

            if (!backup && normalizedActiveUrl && normalizedActiveUrl !== TORRSERVER_LOCAL_URL) {
                Storage.set(TORRSERVER_CONNECTION_BACKUP, {
                    url: Storage.get('torrserver_url'),
                    urlTwo: Storage.get('torrserver_url_two'),
                    useLink: Storage.get('torrserver_use_link')
                })
                Storage.set('torrserver_url_two', TORRSERVER_LOCAL_URL)
                Storage.set('torrserver_use_link', 'two')
            }
            else if (!backup && normalizedActiveUrl === TORRSERVER_LOCAL_URL) {
                Storage.set('torrserver_use_link', Storage.get('torrserver_use_link') || 'one')
            }
            else if (!backup && !normalizedActiveUrl) {
                Storage.set('torrserver_url', TORRSERVER_LOCAL_URL)
                Storage.set('torrserver_use_link', 'one')
            }

            // GST включаем только после успешной проверки /gst/echo менеджером.
            Storage.set('torrserver_gts', true)
        }
        else if (backup) {
            Storage.set('torrserver_url', backup.url || '')
            Storage.set('torrserver_url_two', backup.urlTwo || '')
            Storage.set('torrserver_use_link', backup.useLink || 'one')
            Storage.erase(TORRSERVER_CONNECTION_BACKUP)
        }
    }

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

    function formatTorrServerBytes(value) {
        if (!Number.isFinite(value) || value <= 0) return '0 МБ';
        const mb = value / 1024 / 1024;
        return mb >= 100 ? Math.round(mb) + ' МБ' : mb.toFixed(1).replace('.', ',') + ' МБ';
    }

    function updateTorrServerInstallProgress(progress) {
        if (!comp || !progress) return;

        const box = comp.find('.torrserver-gst-manager__progress');
        const title = comp.find('.torrserver-gst-manager__progress-title');
        const details = comp.find('.torrserver-gst-manager__progress-details');
        const bar = comp.find('.torrserver-gst-manager__progress-bar');
        const labels = {
            checking: 'settings_server_gst_progress_checking',
            preparing: 'settings_server_gst_progress_preparing',
            downloading: 'settings_server_gst_progress_downloading',
            verifying: 'settings_server_gst_progress_verifying',
            installing: 'settings_server_gst_progress_installing',
            starting: 'settings_server_gst_progress_starting',
            completed: 'settings_server_gst_progress_completed',
            failed: 'settings_server_gst_progress_failed'
        };
        const percent = Math.max(0, Math.min(100, Number(progress.percent) || 0));
        const label = Lang.translate(labels[progress.phase] || 'settings_server_gst_progress_preparing');
        title.text(progress.phase === 'downloading' && progress.total ? label + ' · ' + percent + '%' : label);
        bar.css('width', percent + '%');

        let info = '';
        if (progress.phase === 'downloading') {
            info = formatTorrServerBytes(progress.received) + ' / ' + (progress.total ? formatTorrServerBytes(progress.total) : '—');
            if (progress.speed > 0) info += ' · ' + formatTorrServerBytes(progress.speed) + '/с';
            if (Number.isFinite(progress.eta)) info += ' · ' + progress.eta + ' с';
        }
        else if (progress.phase === 'failed' && progress.message) info = progress.message;
        details.text(info);
        box.removeClass('hide');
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
        const canManage = status.serverType === 'none'
        const primary = !status.installed
            ? 'settings_server_gst_install'
            : status.running && status.managedProcess
                ? 'settings_server_gst_stop'
                : 'settings_server_gst_start'
        const showPrimary = canManage && (!status.installed || !status.running || status.managedProcess)

        comp.find('[data-name="torrserver_gst_primary"]').toggleClass('hide', !showPrimary)
        comp.find('.torrserver-gst-manager__primary-label').text(Lang.translate(primary))
        comp.find('[data-name="torrserver_gst_update"]').toggleClass('hide', !status.installed || !status.updateAvailable || !canManage)
        comp.find('[data-name="torrserver_gst_autostart"]').toggleClass('hide', !status.installed)
        comp.find('.torrserver-gst-manager__advanced-toggle').toggleClass('hide', !status.installed)
        comp.find('[data-name="torrserver_gst_restart"]').toggleClass('hide', !status.installed || !status.managedProcess)
        comp.find('[data-name="torrserver_gst_folder"]').toggleClass('hide', !status.installed)
        comp.find('[data-name="torrserver_gst_logs"]').toggleClass('hide', !status.installed)
        comp.find('[data-name="torrserver_gst_uninstall"]').toggleClass('hide', !status.installed)

        comp.find('[data-name="torrserver_gst_autostart"] .settings-param__name')
            .text(Lang.translate(status.autoStart ? 'settings_server_gst_autostart_enabled' : 'settings_server_gst_autostart_disabled'))
    }

    async function refreshTorrServerManager(message) {
        if (!window.lampaDesktop || !window.lampaDesktop.torrServerStatus) return

        try {
            const status = await window.lampaDesktop.torrServerStatus()
            syncTorrServerConnection(Boolean(status.running))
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

        let removeProgressListener = null

        try {
            let result
            let message = ''

            if (name === 'torrserver_gst_advanced') {
                const advanced = comp.find('.torrserver-gst-manager__advanced')
                const expanded = advanced.hasClass('hide')
                advanced.toggleClass('hide', !expanded)
                comp.find('.torrserver-gst-manager__advanced-toggle .settings-param__name')
                    .text(Lang.translate(expanded ? 'settings_server_gst_less' : 'settings_server_gst_more'))
                return
            }
            else if (name === 'torrserver_gst_primary') {
                if (!managerStatus?.installed) name = 'torrserver_gst_install'
                else if (managerStatus.running && managerStatus.managedProcess) name = 'torrserver_gst_stop'
                else name = 'torrserver_gst_start'
            }

            if (name === 'torrserver_gst_install' || name === 'torrserver_gst_update') {
                updateTorrServerInstallProgress({ phase: 'checking' })
                removeProgressListener = window.lampaDesktop.onTorrServerInstallProgress(updateTorrServerInstallProgress)
                result = await window.lampaDesktop.torrServerInstall()
            }
            else if (name === 'torrserver_gst_start') result = await window.lampaDesktop.torrServerStart()
            else if (name === 'torrserver_gst_stop') result = await window.lampaDesktop.torrServerStop()
            else if (name === 'torrserver_gst_restart') result = await window.lampaDesktop.torrServerRestart()
            else if (name === 'torrserver_gst_autostart') result = await window.lampaDesktop.torrServerAutoStart(!managerStatus?.autoStart)
            else if (name === 'torrserver_gst_folder') result = await window.lampaDesktop.torrServerOpenFolder()
            else if (name === 'torrserver_gst_logs') result = await window.lampaDesktop.torrServerOpenLogs()
            else if (name === 'torrserver_gst_uninstall') result = await window.lampaDesktop.torrServerUninstall()

            if (result && typeof result.installed === 'boolean') {
                updateTorrServerManager(result, message)
            }
            else {
                await refreshTorrServerManager(message)
            }
        }
        catch (error) {
            if (name === 'torrserver_gst_install' || name === 'torrserver_gst_update') {
                updateTorrServerInstallProgress({ phase: 'failed', message: error.message || 'Операция не выполнена.' })
            }
            await refreshTorrServerManager(error.message || 'Операция не выполнена.')
        }
        finally {
            if (removeProgressListener) removeProgressListener()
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