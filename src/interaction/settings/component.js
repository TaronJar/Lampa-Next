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
    let comp = ['lampa_next_content', 'lampa_next_security', 'lampa_next_interface', 'lampa_next_updates'].includes(name) ? $('<div></div>') : Template.get('settings_'+name)
    let last
    let managerStatus = null
    let managerBusy = false
    let torrServerInstallButtonsDisabled = false
    let managerRefreshId = 0
    let managerInitialFocusPending = !component_params.focus_name && typeof component_params.last_index === 'undefined'
    let removeProgressListener = null

    function syncTorrServerConnection(running, port) {
        if (running) {
            // Адрес GST хранится отдельно и не меняет пользовательский адрес обычного TorrServer.
            const gstPort = Number(port) || 8091
            Storage.set('torrserver_gts_url', 'http://127.0.0.1:' + gstPort)
            Storage.set('torrserver_gts', true)
        }
        else {
            Storage.erase('torrserver_gts_url')
            Storage.set('torrserver_gts', false)
        }

        // Удаляем резервную запись старой схемы, если она осталась после обновления.
        Storage.erase('lampa_next_torrserver_connection_backup')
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
        if (progress.phase === 'completed') {
            box.addClass('hide');
            title.text('');
            details.text('');
            bar.css('width', '0%');
            return;
        }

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

    function setTorrServerInstallButtonsDisabled(disabled) {
        torrServerInstallButtonsDisabled = disabled
        const buttons = comp && comp.find('[data-name="torrserver_gst_primary"], [data-name="torrserver_gst_update"]')
        if (!buttons || !buttons.length) return

        buttons
            .toggleClass('torrserver-gst-manager__button-disabled', disabled)
            .attr('aria-disabled', disabled ? 'true' : 'false')
            .css('opacity', disabled ? '0.4' : '')
            .css('pointer-events', disabled ? 'none' : '')
    }

    async function syncTorrServerInstallState() {
        if (!window.lampaDesktop || !window.lampaDesktop.torrServerInstallProgress) {
            setTorrServerInstallButtonsDisabled(false)
            return false
        }

        try {
            const progress = await window.lampaDesktop.torrServerInstallProgress()
            const inProgress = Boolean(progress && progress.inProgress)

            setTorrServerInstallButtonsDisabled(inProgress)

            if (progress && progress.phase && comp) {
                updateTorrServerInstallProgress(progress)
            }

            return inProgress
        }
        catch (_) {
            // При недоступности IPC не оставляем интерфейс навсегда заблокированным.
            setTorrServerInstallButtonsDisabled(false)
            return false
        }
    }

    function updateTorrServerManager(status, message) {
        if (!comp) return

        if (!status) {
            if (message) {
                comp.find('.torrserver-gst-manager__status-indicator')
                    .attr('title', message)
                    .attr('aria-label', message)
            }
            return
        }

        managerStatus = status

        const isGstRunning = Boolean(status.running) && (status.serverType === 'managed-gst' || status.serverType === 'external-gst')
        const hasConflict = status.serverType === 'ordinary' || status.serverType === 'other'
        const indicatorColor = isGstRunning ? '#22c55e' : hasConflict ? '#ef4444' : '#8b8b8b'
        const statusLabel = isGstRunning
            ? Lang.translate(status.serverType === 'managed-gst' ? 'settings_server_gst_state_managed' : 'settings_server_gst_state_external')
            : hasConflict
                ? Lang.translate(status.serverType === 'ordinary' ? 'settings_server_gst_state_ordinary' : 'settings_server_gst_state_conflict')
                : Lang.translate(status.installed ? 'settings_server_gst_state_stopped' : 'settings_server_gst_state_missing')
        const statusHint = message ? statusLabel + ' · ' + message : statusLabel

        comp.find('.torrserver-gst-manager__status-indicator')
            .css('background-color', indicatorColor)
            .attr('title', statusHint)
            .attr('aria-label', statusHint)

        const currentVersion = status.version || status.serverVersion
        let updates = ''
        if (currentVersion) {
            updates = Lang.translate('settings_server_gst_version') + ': ' + currentVersion
        }
        else if (status.installed) {
            updates = Lang.translate('settings_server_gst_version') + ': ' + Lang.translate('settings_server_gst_version_unknown')
        }

        if (status.fileModified) {
            const modified = Lang.translate('settings_server_gst_file_modified')
            updates += (updates ? ' · ' : '') + modified
        }

        if (status.updateError) {
            updates += (updates ? ' · ' : '') + Lang.translate('settings_server_gst_update_check_failed') + ': ' + status.updateError
        }
        else if (status.updateAvailable) {
            updates += (updates ? ' · ' : '') + Lang.translate('settings_server_gst_update_available') + ': ' + status.latestVersion
        }
        else if (status.latestVersion) {
            updates += (updates ? ' · ' : '') + Lang.translate('settings_server_gst_latest') + ': ' + status.latestVersion
        }

        // Обновляем только текст: высота строки версии зарезервирована в шаблоне,
        // поэтому список настроек и позиция фокуса не смещаются.
        comp.find('.torrserver-gst-manager__updates').text(updates)
        const canManage = status.serverType === 'none' || status.serverType === 'managed-gst'
        const primary = !status.installed
            ? 'settings_server_gst_install'
            : status.running && status.managedProcess
                ? 'settings_server_gst_stop'
                : 'settings_server_gst_start'
        const showPrimary = canManage && (!status.installed || !status.running || status.managedProcess)

        // Не показываем шаблонное действие до получения реального статуса менеджера.
        comp.find('[data-name="torrserver_gst_primary"]')
            .toggleClass('hide', !showPrimary)
            .css('display', showPrimary ? '' : 'none')
        comp.find('.torrserver-gst-manager__primary-label').text(Lang.translate(primary))
        const primaryDescription = primary === 'settings_server_gst_install'
            ? 'settings_server_gst_install_descr'
            : primary === 'settings_server_gst_stop'
                ? 'settings_server_gst_stop_descr'
                : 'settings_server_gst_start_descr'
        comp.find('.torrserver-gst-manager__primary-descr').text(Lang.translate(primaryDescription))
        comp.find('[data-name="torrserver_gst_update"]').toggleClass('hide', !status.installed || !status.updateAvailable || !canManage)
        comp.find('[data-name="torrserver_gst_autostart"]').toggleClass('hide', !status.installed)
        comp.find('[data-name="torrserver_gst_folder"]').toggleClass('hide', !status.installed)
        comp.find('[data-name="torrserver_gst_logs"]').toggleClass('hide', !status.installed)
        comp.find('[data-name="torrserver_gst_uninstall"]').toggleClass('hide', !status.installed)

        comp.find('[data-name="torrserver_gst_autostart"] .settings-param__name')
            .text(Lang.translate(status.autoStart ? 'settings_server_gst_autostart_enabled' : 'settings_server_gst_autostart_disabled'))

        // При первом открытии выбираем фокус только после определения
        // видимости кнопок. Если сервер не установлен, это будет кнопка установки,
        // а не постоянно доступный пункт «Дополнительно».
        if (managerInitialFocusPending) {
            const primaryButton = comp.find('[data-name="torrserver_gst_primary"]:visible')
            last = primaryButton.length ? primaryButton[0] : comp.find('.selector:visible').first()[0]
            managerInitialFocusPending = false

            if (last) {
                Controller.collectionFocus(last, comp)
                scrl.update($(last), true)
            }
        }
    }

    async function refreshTorrServerManager(message) {
        if (!window.lampaDesktop || !window.lampaDesktop.torrServerStatus) return

        const refreshId = ++managerRefreshId

        try {
            const status = await window.lampaDesktop.torrServerStatus()
            // Более поздний запрос уже получил актуальное состояние. Старый
            // ответ не должен перезаписывать его после установки/запуска.
            if (refreshId !== managerRefreshId) return

            syncTorrServerConnection(Boolean(status.running), status.port)
            updateTorrServerManager(status, message)

            if (status.installed && window.lampaDesktop.torrServerCheckUpdates) {
                const updates = await window.lampaDesktop.torrServerCheckUpdates()
                if (refreshId !== managerRefreshId) return

                updateTorrServerManager({ ...managerStatus, ...updates }, message)
            }
        }
        catch (error) {
            if (refreshId !== managerRefreshId) return
            updateTorrServerManager(managerStatus, error.message || 'Не удалось получить состояние менеджера.')
        }
    }

    function confirmTorrServerUninstall() {
        return new Promise(resolve => {
            const styleId = 'lampa-next-torrserver-confirm-style';
            if (!document.getElementById(styleId)) {
                const style = document.createElement('style');
                style.id = styleId;
                style.textContent = `
                    .lampa-next-confirm-overlay {
                        position: fixed; inset: 0; z-index: 100000;
                        display: flex; align-items: center; justify-content: center;
                        padding: 24px; background: rgba(0, 0, 0, .72);
                        backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px);
                        animation: lampa-next-confirm-fade .16s ease-out;
                    }
                    .lampa-next-confirm {
                        width: min(440px, 100%); box-sizing: border-box;
                        padding: 28px; border-radius: 16px;
                        color: var(--color-white, #f5f5f5);
                        background: var(--color-background, #242629);
                        border: 1px solid rgba(255,255,255,.1);
                        box-shadow: 0 22px 70px rgba(0,0,0,.48);
                        font-family: inherit; outline: none;
                        animation: lampa-next-confirm-pop .18s ease-out;
                    }
                    .lampa-next-confirm__icon {
                        width: 44px; height: 44px; display: flex; align-items: center;
                        justify-content: center; margin-bottom: 18px; border-radius: 12px;
                        color: #ffb454; background: rgba(255,180,84,.13);
                        font-size: 25px; font-weight: 600;
                    }
                    .lampa-next-confirm__title { margin: 0 0 10px; font-size: 1.35em; font-weight: 600; }
                    .lampa-next-confirm__text { margin: 0; color: rgba(255,255,255,.72); font-size: .96em; line-height: 1.55; }
                    .lampa-next-confirm__note {
                        margin-top: 14px; padding: 11px 13px; border-radius: 9px;
                        color: rgba(255,255,255,.66); background: rgba(255,255,255,.055);
                        font-size: .86em; line-height: 1.45;
                    }
                    .lampa-next-confirm__actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 24px; }
                    .lampa-next-confirm__button {
                        min-width: 104px; padding: 11px 17px; border: 0; border-radius: 9px;
                        color: inherit; background: rgba(255,255,255,.1); font: inherit;
                        font-size: .92em; cursor: pointer; transition: background .15s, transform .15s;
                    }
                    .lampa-next-confirm__button:hover { background: rgba(255,255,255,.17); }
                    .lampa-next-confirm__button:active { transform: scale(.97); }
                    .lampa-next-confirm__button:focus-visible { outline: 2px solid rgba(255,255,255,.8); outline-offset: 3px; }
                    .lampa-next-confirm__button--danger { color: #fff; background: #c74747; }
                    .lampa-next-confirm__button--danger:hover { background: #d65353; }
                    @keyframes lampa-next-confirm-fade { from { opacity: 0; } to { opacity: 1; } }
                    @keyframes lampa-next-confirm-pop { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
                    @media (prefers-reduced-motion: reduce) {
                        .lampa-next-confirm-overlay, .lampa-next-confirm { animation: none; }
                        .lampa-next-confirm__button { transition: none; }
                    }
                    @media (max-width: 480px) {
                        .lampa-next-confirm { padding: 22px; }
                        .lampa-next-confirm__actions { flex-direction: column-reverse; }
                        .lampa-next-confirm__button { width: 100%; }
                    }
                `;
                document.head.appendChild(style);
            }

            const overlay = document.createElement('div');
            overlay.className = 'lampa-next-confirm-overlay';
            overlay.innerHTML = `
                <section class="lampa-next-confirm" role="alertdialog" aria-modal="true"
                    aria-labelledby="lampa-next-confirm-title" aria-describedby="lampa-next-confirm-text" tabindex="-1">
                    <div class="lampa-next-confirm__icon" aria-hidden="true">!</div>
                    <h2 class="lampa-next-confirm__title" id="lampa-next-confirm-title">Удаление TorrServer GST</h2>
                    <p class="lampa-next-confirm__text" id="lampa-next-confirm-text">Удалить исполняемый файл TorrServer GST?</p>
                    <div class="lampa-next-confirm__note">Папки <b>config</b> и <b>data</b> останутся на компьютере. Их можно удалить вручную.</div>
                    <div class="lampa-next-confirm__actions">
                        <button class="lampa-next-confirm__button" type="button" data-action="cancel">Отмена</button>
                        <button class="lampa-next-confirm__button lampa-next-confirm__button--danger" type="button" data-action="confirm">Удалить</button>
                    </div>
                </section>
            `;

            const previousFocus = document.activeElement;
            const cancelButton = overlay.querySelector('[data-action="cancel"]');
            const confirmButton = overlay.querySelector('[data-action="confirm"]');
            let settled = false;

            function close(confirmed) {
                if (settled) return;
                settled = true;
                document.removeEventListener('keydown', onKeyDown, true);
                overlay.remove();
                if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
                resolve(confirmed);
            }

            function onKeyDown(event) {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    close(false);
                }
                else if (event.key === 'Tab') {
                    event.preventDefault();
                    (document.activeElement === cancelButton ? confirmButton : cancelButton).focus();
                }
            }

            cancelButton.addEventListener('click', () => close(false));
            confirmButton.addEventListener('click', () => close(true));
            overlay.addEventListener('click', event => {
                if (event.target === overlay) close(false);
            });
            document.addEventListener('keydown', onKeyDown, true);
            document.body.appendChild(overlay);
            cancelButton.focus();
        });
    }

    async function runTorrServerManagerAction(name) {
        if (managerBusy || !window.lampaDesktop) return
        managerBusy = true

        let installCompleted = false
        let installSucceeded = false
        let uninstallSucceeded = false

        try {
            let result
            let message = ''

            if (name === 'torrserver_gst_advanced') {
                if (component_params.onNavigate) component_params.onNavigate('torrserver_gst_advanced', 'torrserver_gst_advanced')
                return
            }
            else if (name === 'torrserver_gst_primary') {
                if (!managerStatus?.installed) name = 'torrserver_gst_install'
                else if (managerStatus.running && managerStatus.managedProcess) name = 'torrserver_gst_stop'
                else name = 'torrserver_gst_start'
            }

            if (name === 'torrserver_gst_install' || name === 'torrserver_gst_update') {
                // Блокируем установку и обновление до завершения операции.
                setTorrServerInstallButtonsDisabled(true)

                // Инвалидируем все проверки, начатые до установки.
                managerRefreshId++
                updateTorrServerInstallProgress({ phase: 'checking' })
                result = await window.lampaDesktop.torrServerInstall()
                installCompleted = true
            }
            else if (name === 'torrserver_gst_start') result = await window.lampaDesktop.torrServerStart()
            else if (name === 'torrserver_gst_stop') result = await window.lampaDesktop.torrServerStop()
            else if (name === 'torrserver_gst_autostart') result = await window.lampaDesktop.torrServerAutoStart(!managerStatus?.autoStart)
            else if (name === 'torrserver_gst_folder') result = await window.lampaDesktop.torrServerOpenFolder()
            else if (name === 'torrserver_gst_logs') result = await window.lampaDesktop.torrServerOpenLogs()
            else if (name === 'torrserver_gst_uninstall') {
                const confirmed = await confirmTorrServerUninstall()
                if (!confirmed) return

                result = await window.lampaDesktop.torrServerUninstall()
                if (!result || result.installed !== false) {
                    throw new Error('Удаление завершилось без подтверждения отсутствия TorrServer GST.')
                }
                uninstallSucceeded = true
            }

            if (installCompleted) {
                // install() уже возвращает status() после успешной установки.
                // Применяем этот результат сразу, не теряя подтверждённый installed:true
                // из-за повторного IPC-запроса состояния.
                if (!result || result.installed !== true) {
                    throw new Error('Установка завершилась без подтверждения установленного файла TorrServer GST.')
                }
                installSucceeded = true

                const installRefreshId = ++managerRefreshId
                syncTorrServerConnection(Boolean(result.running), result.port)
                updateTorrServerManager(result, message)

                // Проверка обновлений не должна задерживать обновление основной кнопки
                // или перезаписывать состояние после следующего действия пользователя.
                if (window.lampaDesktop.torrServerCheckUpdates) {
                    window.lampaDesktop.torrServerCheckUpdates().then(updates => {
                        if (installRefreshId === managerRefreshId && managerStatus?.installed && comp) {
                            updateTorrServerManager({ ...managerStatus, ...updates }, message)
                        }
                    }).catch(() => {})
                }
            }
            else if (result && typeof result.installed === 'boolean') {
                // Синхронизируем адрес и режим GST после запуска или остановки.
                if (typeof result.running === 'boolean') {
                    syncTorrServerConnection(result.running, result.port)
                }

                // Частичные ответы (например, переключение автозапуска) не должны
                // стирать данные последней проверки обновлений.
                updateTorrServerManager({ ...managerStatus, ...result }, message)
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
            // Не снимаем блокировку, если Main Process всё ещё выполняет установку.
            await syncTorrServerInstallState()
            if (installCompleted && comp) {
                const progress = comp.find('.torrserver-gst-manager__progress')
                progress.addClass('hide')
                progress.find('.torrserver-gst-manager__progress-title').text('')
                progress.find('.torrserver-gst-manager__progress-details').text('')
                progress.find('.torrserver-gst-manager__progress-bar').css('width', '0%')
            }
            managerBusy = false

            // После успешной установки или удаления перезагружаем только renderer Lampa.
            // Electron Main Process при этом продолжает работать.
            if (installSucceeded || uninstallSucceeded) {
                setTimeout(() => {
                    if (window && window.location) window.location.reload()
                }, 700)
            }
        }
    }

    let appUpdaterState = null
    let removeAppUpdaterListener = null
    let appUpdaterBusy = false

    function updateAppUpdaterUI(state) {
        if (!state || !comp || name !== 'lampa_next_updates') return
        appUpdaterState = state

        const statusLabels = {
            idle: 'Проверка ещё не выполнялась',
            checking: 'Проверяем наличие обновлений…',
            current: 'Установлена последняя версия',
            available: 'Доступно обновление',
            downloading: 'Загрузка обновления…',
            downloaded: 'Обновление готово к установке',
            error: 'Не удалось выполнить проверку или обновление',
            unsupported: 'Проверка доступна только в установленной версии Windows'
        }
        const details = {
            idle: 'Нажмите кнопку ниже, чтобы проверить наличие новой версии.',
            checking: 'Связываемся с сервером релизов GitHub.',
            current: 'Новых версий пока нет.',
            available: 'Доступна версия ' + (state.availableVersion || 'новее') + '. Скачивание начнётся только после нажатия кнопки.',
            downloading: 'Загружено ' + Math.round(state.progress || 0) + '%.',
            downloaded: 'Версия ' + (state.availableVersion || '') + ' загружена. Установка начнётся после перезапуска по вашему выбору.',
            error: state.error || 'Попробуйте проверить обновления позже.',
            unsupported: 'Запустите установленную Windows-версию приложения.'
        }

        comp.find('.lampa-next-updater__version').text(state.currentVersion || '—')
        comp.find('.lampa-next-updater__status').text(statusLabels[state.status] || statusLabels.idle)
        comp.find('.lampa-next-updater__details').text(details[state.status] || '')
        comp.find('.lampa-next-updater__progress').toggleClass('hide', state.status !== 'downloading')
        comp.find('.lampa-next-updater__progress-bar').css('width', Math.max(0, Math.min(100, Number(state.progress) || 0)) + '%')

        const busy = state.status === 'checking' || state.status === 'downloading' || appUpdaterBusy
        comp.find('[data-name="lampa_next_app_update_check"]').toggleClass('hide', busy || state.status === 'unsupported' || state.status === 'available' || state.status === 'downloaded')
        comp.find('[data-name="lampa_next_app_update_download"]').toggleClass('hide', state.status !== 'available' || busy)
        comp.find('[data-name="lampa_next_app_update_install"]').toggleClass('hide', state.status !== 'downloaded')
    }

    async function refreshAppUpdater() {
        if (!window.lampaDesktop || !window.lampaDesktop.appUpdaterState) return
        try {
            updateAppUpdaterUI(await window.lampaDesktop.appUpdaterState())
        } catch (error) {
            updateAppUpdaterUI({ status: 'error', currentVersion: '—', error: error.message })
        }
    }

    async function runAppUpdaterAction(action) {
        if (appUpdaterBusy || !window.lampaDesktop) return
        appUpdaterBusy = true
        updateAppUpdaterUI({ ...(appUpdaterState || {}), status: action.endsWith('check') ? 'checking' : 'downloading' })

        try {
            let state
            if (action === 'lampa_next_app_update_check') state = await window.lampaDesktop.appUpdaterCheck()
            else if (action === 'lampa_next_app_update_download') state = await window.lampaDesktop.appUpdaterDownload()
            else if (action === 'lampa_next_app_update_install') {
                await window.lampaDesktop.appUpdaterInstall()
                return
            }
            updateAppUpdaterUI(state)
        } catch (error) {
            updateAppUpdaterUI({ ...(appUpdaterState || {}), status: 'error', error: error.message })
        } finally {
            appUpdaterBusy = false
            if (comp) refreshAppUpdater()
        }
    }

    function onManagerButton(event) {
        if (!event || typeof event.name !== 'string') return
        if (torrServerInstallButtonsDisabled && (event.name === 'torrserver_gst_primary' || event.name === 'torrserver_gst_update')) return

        if (name === 'lampa_next') {
            if (event.name === 'lampa_next_torrserver_gst') {
                if (component_params.onNavigate) component_params.onNavigate('torrserver_gst', event.name)
                return
            }

            if (event.name === 'lampa_next_content' || event.name === 'lampa_next_security' || event.name === 'lampa_next_interface' || event.name === 'lampa_next_updates') {
                if (component_params.onNavigate) component_params.onNavigate(event.name, event.name)
                return
            }
        }

        if (name === 'lampa_next_updates' && event.name.indexOf('lampa_next_app_update_') === 0) {
            runAppUpdaterAction(event.name)
            return
        }

        if (event.name.indexOf('torrserver_gst_') === 0) {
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

        if (window.lampaDesktop && window.lampaDesktop.onTorrServerInstallProgress) {
            removeProgressListener = window.lampaDesktop.onTorrServerInstallProgress(updateTorrServerInstallProgress)
        }

        if (name === 'lampa_next_updates' && window.lampaDesktop) {
            if (window.lampaDesktop.onAppUpdaterState) {
                removeAppUpdaterListener = window.lampaDesktop.onAppUpdaterState(updateAppUpdaterUI)
            }
            refreshAppUpdater()
        }

        // После перезагрузки renderer состояние кнопок восстанавливается из Main Process.
        // Пока проверка не завершилась, блокируем действия, чтобы не пропустить активную установку.
        if (window.lampaDesktop && window.lampaDesktop.torrServerInstallProgress) {
            setTorrServerInstallButtonsDisabled(true)
            syncTorrServerInstallState()
        }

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
                    if(data.param.layout == 'folder'){
                        item = $(`<div class="settings-folder selector" data-name="${data.param.name}" data-static="true" data-type="button">
                            ${data.param.icon ? '<div class="settings-folder__icon">' + data.param.icon + '</div>' : ''}
                            <div class="settings-folder__name">${data.field.name}</div>
                        </div>`)
                    }
                    else{
                        item = $(`<div class="settings-param selector settings-param--button" data-name="${data.param.name}" data-static="true" data-type="button">
                            <div class="settings-param__name">${data.field.name}</div>
                        </div>`)
                    }
                }

                if(item){
                    if(data.field.description) {
                        const descriptionClass = data.param.type === 'button' && data.param.layout === 'folder'
                            ? 'settings-folder__descr'
                            : 'settings-param__descr'
                        item.append(`<div class="${descriptionClass}">${data.field.description}</div>`)
                    }

                    if(typeof data.onRender == 'function') data.onRender(item)
                    if(typeof data.onChange == 'function') item.data('onChange', data.onChange)

                    comp.append(item)
                } 
            })
        }

        if (name === 'lampa_next_updates') {
            comp.append(`
                <div class="settings-param-title"><span>Обновления Lampa Next</span></div>
                <div class="settings-param">
                    <div class="settings-param__name">Текущая версия</div>
                    <div class="settings-param__descr lampa-next-updater__version">Загрузка...</div>
                </div>
                <div class="settings-param">
                    <div class="settings-param__name lampa-next-updater__status">Проверка ещё не выполнялась</div>
                    <div class="settings-param__descr lampa-next-updater__details"></div>
                    <div class="lampa-next-updater__progress hide" style="height:4px;margin-top:12px;border-radius:4px;background:rgba(255,255,255,.12);overflow:hidden">
                        <div class="lampa-next-updater__progress-bar" style="height:100%;width:0;background:var(--color-white,#fff);transition:width .2s ease"></div>
                    </div>
                </div>
                <div class="settings-param selector settings-param--button" data-name="lampa_next_app_update_check" data-static="true" data-type="button">
                    <div class="settings-param__name">Проверить наличие обновлений</div>
                </div>
                <div class="settings-param selector settings-param--button hide" data-name="lampa_next_app_update_download" data-static="true" data-type="button">
                    <div class="settings-param__name">Скачать обновление</div>
                </div>
                <div class="settings-param selector settings-param--button hide" data-name="lampa_next_app_update_install" data-static="true" data-type="button">
                    <div class="settings-param__name">Перезапустить и установить</div>
                </div>
            `)
        }
    }
    
    /**
     * Стартуем
     */
    function start(){
        addParams()

        buildEvents()

        if(component_params.focus_name) last = comp.find('[data-name="' + component_params.focus_name + '"]')[0]
        else if(typeof component_params.last_index !== 'undefined' && component_params.last_index > 0) last = comp.find('.selector').eq(component_params.last_index)[0]
        else last = comp.find('.selector:visible').first()[0]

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
                destroy()

                if(component_params.onBack) component_params.onBack()
                else Controller.toggle('settings')
            }
        })
    }

    start()

    /**
     * Уничтожить
     */
    let destroyed = false

    const destroy = ()=>{
        if(destroyed) return
        destroyed = true

        scrl.destroy()

        if(comp) comp.remove()

        comp = null

        Params.listener.remove('update_scroll',updateScroll)
        Params.listener.remove('button', onManagerButton)
        if (removeProgressListener) {
            removeProgressListener()
            removeProgressListener = null
        }
        if (removeAppUpdaterListener) {
            removeAppUpdaterListener()
            removeAppUpdaterListener = null
        }
    }

    this.destroy = destroy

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