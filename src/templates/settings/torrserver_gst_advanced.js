let html = `<div>
    <div class="settings-param-title"><span>#{settings_server_gst_more}</span></div>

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
</div>`

export default html
