let html = `<div>
    <div class="settings-param-title"><span>#{settings_server_gst_manager}</span></div>

    <div class="settings-param" data-static="true">
        <div class="settings-param__name">TorrServer GST</div>
        <div class="settings-param__descr torrserver-gst-manager__status">#{settings_server_gst_manager_loading}</div>
        <div class="settings-param__descr torrserver-gst-manager__updates hide"></div>
    </div>

    <div class="settings-param torrserver-gst-manager__progress hide" data-static="true">
        <div class="settings-param__name torrserver-gst-manager__progress-title"></div>
        <div class="torrserver-gst-manager__progress-track" style="height:8px; background:rgba(128,128,128,.25); border-radius:8px; overflow:hidden; margin:10px 0 6px;">
            <div class="torrserver-gst-manager__progress-bar" style="height:100%; width:0%; background:#16a34a; transition:width .15s linear;"></div>
        </div>
        <div class="settings-param__descr torrserver-gst-manager__progress-details"></div>
    </div>

    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_install" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_install}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_start" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_start}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_stop" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_stop}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_restart" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_restart}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_check" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_check}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_update" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_update}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_autostart" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_autostart}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_folder" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_folder}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_logs" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_logs}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_uninstall" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_uninstall}</div>
    </div>
</div>`

export default html