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

    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_primary" data-static="true">
        <div class="settings-param__name torrserver-gst-manager__primary-label">#{settings_server_gst_install}</div>
        <div class="settings-param__descr torrserver-gst-manager__primary-descr">#{settings_server_gst_install_descr}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_update" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_update}</div>
        <div class="settings-param__descr">#{settings_server_gst_update_descr}</div>
    </div>
    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_autostart" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_autostart}</div>
        <div class="settings-param__descr">#{settings_server_gst_autostart_descr}</div>
    </div>
    <div class="settings-param selector settings-param--button hide torrserver-gst-manager__advanced-toggle" data-type="button" data-name="torrserver_gst_advanced" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_more}</div>
        <div class="settings-param__descr">#{settings_server_gst_more_descr}</div>
    </div>
    <div class="torrserver-gst-manager__advanced hide">
        <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_folder" data-static="true">
            <div class="settings-param__name">#{settings_server_gst_folder}</div>
            <div class="settings-param__descr">#{settings_server_gst_folder_descr}</div>
        </div>
        <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_logs" data-static="true">
            <div class="settings-param__name">#{settings_server_gst_logs}</div>
            <div class="settings-param__descr">#{settings_server_gst_logs_descr}</div>
        </div>
        <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_uninstall" data-static="true">
            <div class="settings-param__name">#{settings_server_gst_uninstall}</div>
            <div class="settings-param__descr">#{settings_server_gst_uninstall_descr}</div>
        </div>
    </div>
</div>`

export default html