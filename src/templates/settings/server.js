let html = `<div>
    <div class="settings-param selector is--android" data-type="select" data-name="internal_torrclient" data-children="internal_torrclient">
        <div class="settings-param__name">#{settings_server_client}</div>
        <div class="settings-param__value"></div>
        <div class="settings-param__descr">#{settings_server_client_descr}</div>
    </div>

    <div data-parent="internal_torrclient">
        <div class="settings-param selector" data-type="select" data-name="torrserver_use_link">
            <div class="settings-param__name">#{settings_server_link}</div>
            <div class="settings-param__value"></div>
        </div>

        <div class="settings-param-title"><span>#{settings_server_links}</span></div>

        <div class="settings-param selector" data-type="input" data-name="torrserver_url" placeholder="#{settings_server_placeholder}">
            <div class="settings-param__name">#{settings_server_link_one}</div>
            <div class="settings-param__value"></div>
            <div class="settings-param__descr">#{settings_server_link_one_descr}</div>
            <div class="settings-param__status"></div>
        </div>

        <div class="settings-param selector" data-type="input" data-name="torrserver_url_two" placeholder="#{settings_server_placeholder}">
            <div class="settings-param__name">#{settings_server_link_two}</div>
            <div class="settings-param__value"></div>
            <div class="settings-param__descr">#{settings_server_link_two_descr}</div>
            <div class="settings-param__status"></div>
        </div>
    
    
        <div class="settings-param-title"><span>#{settings_server_additionally}</span></div>

        <div class="settings-param selector" data-type="toggle" data-name="torrserver_savedb">
            <div class="settings-param__name">#{settings_server_base}</div>
            <div class="settings-param__value"></div>
            <div class="settings-param__descr">#{settings_server_base_descr}</div>
        </div>
        
        <div class="settings-param selector" data-type="toggle" data-name="torrserver_preload">
            <div class="settings-param__name">#{settings_server_preload}</div>
            <div class="settings-param__value"></div>
            <div class="settings-param__descr">#{settings_server_preload_descr}</div>
        </div>

        <div class="settings-param selector" data-type="toggle" data-name="torrserver_gts">
            <div class="settings-param__name">#{settings_server_gts}</div>
            <div class="settings-param__value"></div>
            <div class="settings-param__descr">#{settings_server_gts_descr}</div>
        </div>

		<div class="settings-param selector" data-type="toggle" data-name="torrserver_tracktimecode">
            <div class="settings-param__name">#{settings_server_tracktimecode}</div>
            <div class="settings-param__value"></div>
            <div class="settings-param__descr">#{settings_server_tracktimecode_descr}</div>
        </div>


    <div class="settings-param-title is--electron"><span>#{settings_server_gst_manager}</span></div>

    <div class="settings-param is--electron" data-static="true">
        <div class="settings-param__name">TorrServer GST</div>
        <div class="settings-param__descr torrserver-gst-manager__status">#{settings_server_gst_manager_loading}</div>
    </div>

    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_install" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_install}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_start" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_start}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_stop" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_stop}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_restart" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_restart}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_check" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_check}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_update" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_update}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_autostart" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_autostart}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_connect" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_connect}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_folder" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_folder}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_logs" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_logs}</div>
    </div>
    <div class="settings-param selector settings-param--button is--electron" data-type="button" data-name="torrserver_gst_uninstall" data-static="true">
        <div class="settings-param__name">#{settings_server_gst_uninstall}</div>
    </div>

        <div class="settings-param-title"><span>#{settings_server_auth}</span></div>

        <div class="settings-param selector" data-type="toggle" data-name="torrserver_auth" data-children="login">
            <div class="settings-param__name">#{settings_server_password_use}</div>
            <div class="settings-param__value"></div>
        </div>
        
        <div data-parent="login">
            <div class="settings-param selector" data-type="input" data-name="torrserver_login" placeholder="#{settings_server_not_specified}">
                <div class="settings-param__name">#{settings_server_login}</div>
                <div class="settings-param__value"></div>
            </div>

            <div class="settings-param selector" data-type="input" data-name="torrserver_password" data-string="true" placeholder="#{settings_server_not_specified}">
                <div class="settings-param__name">#{settings_server_password}</div>
                <div class="settings-param__value"></div>
            </div>
        </div>
    </div>
</div>`

export default html