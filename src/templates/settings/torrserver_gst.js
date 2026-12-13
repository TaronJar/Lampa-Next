let html = `<div>
    <div class="settings-param-title"><span>#{settings_server_gst_manager}</span></div>

    <div class="settings-param" data-static="true">
        <div class="settings-param__name" style="display:flex; align-items:center; gap:10px;">
            TorrServer GST
            <span class="torrserver-gst-manager__status-indicator" role="status" aria-label="#{settings_server_gst_manager_loading}" title="#{settings_server_gst_manager_loading}" style="display:inline-block; width:9px; height:9px; flex:0 0 9px; border-radius:50%; background:rgba(255,255,255,.35);"></span>
        </div>
        <div class="settings-param__descr torrserver-gst-manager__updates" style="min-height:1.2em; height:1.2em; line-height:1.2em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></div>
        <div class="settings-param__descr torrserver-gst-manager__address hide" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></div>
    </div>

    <div class="settings-param torrserver-gst-manager__progress hide" data-static="true">
        <div class="settings-param__name torrserver-gst-manager__progress-title" role="status" aria-live="polite"></div>
        <div class="torrserver-gst-manager__progress-track" style="height:6px; background:rgba(255,255,255,.1); border-radius:.3em; overflow:hidden; margin:10px 0 6px;">
            <div class="torrserver-gst-manager__progress-bar" role="progressbar" aria-label="#{settings_server_gst_progress_downloading}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="height:100%; width:0%; background:rgba(255,255,255,.9); transition:width .2s ease;"></div>
        </div>
        <div class="settings-param__descr torrserver-gst-manager__progress-details"></div>
    </div>

    <div class="settings-param selector settings-param--button hide" data-type="button" data-name="torrserver_gst_primary" data-static="true" style="display:none;">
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
    <div class="settings-param selector settings-param--button" data-type="button" data-name="torrserver_gst_advanced" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_more}</div>
        <div class="settings-param__descr">#{settings_server_gst_more_descr}</div>
    </div>
</div>`

export default html