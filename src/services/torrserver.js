import Storage from '../core/storage/storage'
import Platform from '../core/platform'
import Base64 from '../utils/base64'
import Noty from '../interaction/noty'
import Utils from '../utils/utils'
import Request from '../utils/reguest'
import Lang from '../core/lang'
import Settings from '../interaction/settings/settings'
import Torserver from '../interaction/torserver'

let torrent_net = new Request()

/**
 * Инициализация работы с локальным торрент сервером, проверка доступности и настройка
 * @returns {void}
 */
function init(){
    Storage.listener.follow('change', function (e) {
        if (e.name == 'torrserver_url') check(e.name)
        if (e.name == 'torrserver_url_two') check(e.name)
        if (e.name == 'torrserver_use_link') check(e.value == 'one' ? 'torrserver_url' : 'torrserver_url_two')
    })

    Settings.listener.follow('open', function (e){
        if(e.name == 'main'){
            Torserver.gstCheck()
        }
        else if(e.name == 'server'){
            // Проверяем оба сохранённых адреса при каждом открытии раздела.
            // Проверка выбранного адреса отдельно не должна оставлять второй
            // индикатор в неопределённом состоянии.
            check('torrserver_url', false)
            check('torrserver_url_two', false)

            if(!Torserver.gstExist()) e.body.find('[data-name="torrserver_gts"]').remove()
        }
        else torrent_net.clear() 
    })
}

const checkRequests = {}

function check(name, notify = true) {
    if(Platform.is('android') && !Storage.field('internal_torrclient')) return

    const requestId = (checkRequests[name] || 0) + 1
    checkRequests[name] = requestId

    const url = Storage.get(name)
    const getStatus = () => $('[data-name="'+name+'"]').find('.settings-param__status')

    if(!url){
        getStatus().removeClass('active error wait')
        return
    }

    getStatus().removeClass('active error wait').addClass('wait')

    torrent_net.timeout(10000)

    const head = {}
    if(Storage.field('torrserver_auth')){
        head.headers = {
            Authorization: "Basic " + Base64.encode(Storage.get('torrserver_login')+':'+Storage.value('torrserver_password'))
        }
    }

    // Проверяем именно API TorrServer, а не корневую страницу сервера.
    // Успешный ответ должен содержать CacheSize, как и в Torserver.connected().
    torrent_net.native(Utils.checkEmptyUrl(url) + '/settings', (json)=>{
        if(checkRequests[name] !== requestId) return

        const item = getStatus()
        if(json && typeof json.CacheSize !== 'undefined'){
            item.removeClass('wait error').addClass('active')
        }
        else{
            item.removeClass('wait active').addClass('error')
        }
    }, (a, c)=> {
        if(checkRequests[name] !== requestId) return

        const item = getStatus()
        if(a.status == 401){
            item.removeClass('wait error').addClass('active')

            if(notify) Noty.show(Lang.translate('torrent_error_check_no_auth') + ' - ' + url, {time: 5000})
        }
        else{
            item.removeClass('wait active').addClass('error')

            if(notify) Noty.show(torrent_net.errorDecode(a, c) + ' - ' + url, {time: 5000})
        }
    }, JSON.stringify({action: 'get'}), head)
}

export default {
    init
}