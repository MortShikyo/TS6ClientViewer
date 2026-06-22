//@ts-check
import { interfaceAlignment, interfaceCustomAppId, interfaceDisableLocalClientColor, interfaceDisplayMode, interfaceDiv, interfaceHideChannel, interfaceHideEmpty, interfaceHideStatus, interfaceOnlyTalking, interfaceGeneratedUrl, interfaceScaleSlider, interfaceServer, interfaceServerList, interfaceServerName, interfaceShowAvatars, interfaceShowQueryClients, interfaceShowSpacers, interfaceUseCustomId, interfaceViewerMode, interfaceAppPort, interfaceScale, interfaceFollowChannel, interfaceHideAwayMessage, viewerDiv, hintScreenDiv, interfaceFollowChannelName, interfaceFollowSpecificChannel, interfaceShowSubchannels, interfaceHideLocalClient, interfaceChannelMode, interfaceChannelName, interfaceChannelList } from "../PreloadedElements.js";
import Handler from "../ts/Handler.js";
import Server from "../ts/Server.js";
import Viewer from "../viewer/Viewer.js";

export default class Interface {
    #handler;
    #viewer;
    
    /**
     * 
     * @param {Handler} handler
     * @param {Viewer} viewer 
     * @param {{customId: string | undefined, appPort: number, mode: import("../viewer/Viewer.js").ViewerMode, serverSelectMode: import("../viewer/Viewer.js").ServerSelectMode, serverSelectModeOptions: *, scale: number, horizontalAlignment: string, verticalAlignment: string, localClientColorEnabled: boolean, channelHidden: boolean, silentClientsHidden: boolean, statusHidden: boolean, avatarsShown: boolean, spacersShown: boolean, emptyChannelsHidden: boolean, queryClientsShown: boolean, channelFollowed: boolean, followChannelName: string, awayMessageHidden: boolean, subChannelsShown: boolean, localClientHidden: boolean, channelSelectMode: import("../viewer/Viewer.js").ChannelSelectMode, channelSelectModeOptions: *}} prefillOptions 
     */
    constructor(handler, viewer, {customId, appPort, mode, serverSelectMode, serverSelectModeOptions, scale, horizontalAlignment, verticalAlignment, localClientColorEnabled, channelHidden, silentClientsHidden, statusHidden, avatarsShown, spacersShown, emptyChannelsHidden, queryClientsShown, channelFollowed, followChannelName, awayMessageHidden, subChannelsShown, localClientHidden, channelSelectMode, channelSelectModeOptions}) {
        this.#handler = handler;
        this.#viewer = viewer;
        
        //Prefilled Values
        if(customId) {
            interfaceUseCustomId.checked = true;
            interfaceCustomAppId.value = customId;
            interfaceCustomAppId.disabled = false;
        }
        
        interfaceAppPort.value = `${appPort}`;
        
        interfaceViewerMode.value = mode;
        
        interfaceServer.value = serverSelectMode;
        if(serverSelectMode === "by_name") {
            interfaceServerName.value = serverSelectModeOptions.name;
        }
        
        interfaceAlignment.value = `${horizontalAlignment}-${verticalAlignment}`;
        
        interfaceHideChannel.checked = channelHidden;
        interfaceShowSubchannels.checked = subChannelsShown;
        interfaceFollowChannel.checked = channelFollowed;
        interfaceFollowChannelName.value = followChannelName;
        
        const channelHideable = mode === "channel";
        const subChannelsHideable = channelHideable;
        const channelFollowable = !channelHideable;
        interfaceHideChannel.parentElement?.classList.toggle("hidden", !channelHideable);
        interfaceShowSubchannels.parentElement?.classList.toggle("hidden", !subChannelsHideable);
        interfaceFollowChannel.parentElement?.classList.toggle("hidden", !channelFollowable);
        interfaceFollowChannelName.parentElement?.classList.toggle("hidden", !channelFollowable);
        interfaceChannelMode.parentElement?.classList.toggle("hidden", !channelHideable);
        interfaceChannelName.parentElement?.classList.toggle("hidden", !channelHideable || channelSelectMode !== "by_name");
        interfaceChannelList.parentElement?.classList.toggle("hidden", !channelHideable || channelSelectMode !== "by_name");
        
        interfaceHideStatus.checked = statusHidden;
        interfaceHideAwayMessage.checked = awayMessageHidden;
        interfaceOnlyTalking.checked = silentClientsHidden;
        interfaceShowAvatars.checked = avatarsShown;
        interfaceHideEmpty.checked = emptyChannelsHidden;
        interfaceShowSpacers.checked = spacersShown;
        interfaceHideLocalClient.checked = localClientHidden;
        interfaceDisableLocalClientColor.checked = !localClientColorEnabled;
        interfaceShowQueryClients.checked = queryClientsShown;
        
        interfaceShowAvatars.disabled = interfaceHideStatus.checked;
        interfaceDisableLocalClientColor.disabled = interfaceHideLocalClient.checked;
        
        interfaceScaleSlider.value = `${Math.max(0, Math.min(4, scale))}`;
        interfaceScale.value = `${scale}`;
        
        interfaceChannelMode.value = channelSelectMode;
        const channelNameChoosable = channelSelectMode === "by_name";
        interfaceChannelName.disabled = !channelNameChoosable;
        interfaceChannelList.disabled = !channelNameChoosable;
        if(channelSelectMode === "by_name") {
            interfaceChannelName.value = channelSelectModeOptions.name;
        }
        
        //Init
        this.#init();
    }
    
    #init() {
        const self = this;
        
        for(const server of this.#handler.getServers()) {
            this.#registerServer(server);
        }
        
        this.#handler.onNewServer(function(server) {
            self.#registerServer(server);
        });
        
        this.#viewer.onServerChange(function() {
            self.#populateChannelList();
        });
        
        this.#initDynamicInterface();
        this.#initPreviewUpdater();
        this.#populateChannelList();
        this.updateGeneratedURL();
    }
    
    #initDynamicInterface() {
        const self = this;
        
        interfaceUseCustomId.addEventListener("change", function() {
            interfaceCustomAppId.disabled = !interfaceUseCustomId.checked;
        });
        
        interfaceAppPort.addEventListener("change", function() {
            self.#handler.disconnect();
            self.#handler.setApiPort(Number.parseInt(this.value));
            self.#handler.connect();
            viewerDiv.textContent = "";
            hintScreenDiv.classList.remove("hidden");
        });
        
        interfaceServer.addEventListener("change", function() {
            const serverNameChoosable = interfaceServer.value === "by_name";
            
            interfaceServerName.disabled = !serverNameChoosable;
            interfaceServerList.disabled = !serverNameChoosable;
            
            self.#populateChannelList();
        });
        
        interfaceServerList.addEventListener("change", function() {
            interfaceServerName.value = interfaceServerList.value;
            
            self.#viewer.setServerSelectMode("by_name", {name: interfaceServerList.value});
            
            self.#populateChannelList();
            self.updateGeneratedURL();
        });
        
        interfaceViewerMode.addEventListener("change", function() {
            const channelHideable = interfaceViewerMode.value === "channel";
            const subChannelsHideable = channelHideable;
            const channelFollowable = !channelHideable;
            
            interfaceHideChannel.parentElement?.classList.toggle("hidden", !channelHideable);
            interfaceShowSubchannels.parentElement?.classList.toggle("hidden", !subChannelsHideable);
            interfaceFollowChannel.parentElement?.classList.toggle("hidden", !channelFollowable);
            interfaceFollowChannelName.parentElement?.classList.toggle("hidden", !channelFollowable);
            interfaceChannelMode.parentElement?.classList.toggle("hidden", !channelHideable);
            interfaceChannelName.parentElement?.classList.toggle("hidden", !channelHideable || interfaceChannelMode.value !== "by_name");
            interfaceChannelList.parentElement?.classList.toggle("hidden", !channelHideable || interfaceChannelMode.value !== "by_name");
        });
        
        interfaceFollowChannel.addEventListener("change", function() {
            if(this.checked) {
                interfaceFollowSpecificChannel.checked = false;
                self.#viewer.setFollowChannelName("");
                self.updateGeneratedURL();
            }
        });
        
        interfaceFollowSpecificChannel.addEventListener("change", function() {
            interfaceFollowChannelName.disabled = !this.checked;
            interfaceFollowChannel.checked = false;
            self.#viewer.setChannelFollowed(false);
            self.updateGeneratedURL();
        });
        
        interfaceHideStatus.addEventListener("change", function() {
            interfaceShowAvatars.disabled = this.checked;
        });
        
        interfaceHideLocalClient.addEventListener("change", function() {
            interfaceDisableLocalClientColor.disabled = this.checked;
        });
        
        interfaceScaleSlider.addEventListener("input", function() {
            interfaceScale.value = interfaceScaleSlider.value;
        });
        
        interfaceScale.addEventListener("input", function() {
            const scale = Number.parseFloat(this.value);
            
            if(isNaN(scale)) return;
            
            interfaceScaleSlider.value = `${Math.max(0, Math.min(4, scale))}`;
        });
        
        interfaceChannelMode.addEventListener("change", function() {
            const channelNameChoosable = interfaceChannelMode.value === "by_name";
            
            interfaceChannelName.disabled = !channelNameChoosable;
            interfaceChannelList.disabled = !channelNameChoosable;
            
            interfaceChannelName.parentElement?.classList.toggle("hidden", !channelNameChoosable);
            interfaceChannelList.parentElement?.classList.toggle("hidden", !channelNameChoosable);
            
            self.#populateChannelList();
            
            if(channelNameChoosable && interfaceChannelName.value === "" && interfaceChannelList.options.length > 0) {
                interfaceChannelName.value = interfaceChannelList.options[0].value;
                interfaceChannelList.value = interfaceChannelList.options[0].value;
            }
        });
        
        interfaceChannelList.addEventListener("change", function() {
            interfaceChannelName.value = interfaceChannelList.value;
            
            self.#viewer.setChannelSelectMode("by_name", {name: interfaceChannelList.value});
            self.#viewer.refreshViewer();
            
            self.updateGeneratedURL();
        });
    }
    
    #initPreviewUpdater() {
        const self = this;
        
        interfaceUseCustomId.addEventListener("change", function() {
            self.updateGeneratedURL();
        });
        
        interfaceCustomAppId.addEventListener("input", function() {
            self.updateGeneratedURL();
        });
        
        interfaceAppPort.addEventListener("input", function() {
            self.updateGeneratedURL();
        });
        
        interfaceDisplayMode.addEventListener("change", function() {
            self.updateGeneratedURL();
        });
        
        interfaceViewerMode.addEventListener("change", function() {
            //@ts-ignore
            self.#viewer.setMode(this.value);
            
            self.updateGeneratedURL();
        });
        
        interfaceServer.addEventListener("change", function() {
            //@ts-ignore
            self.#viewer.setServerSelectMode(this.value, {name: interfaceServerName.value});
            
            self.#populateChannelList();
            self.updateGeneratedURL();
        });
        
        interfaceAlignment.addEventListener("change", function() {
            const alignment = this.value.split("-");
            const horizontalAlignment = alignment[0];
            const verticalAlignment = alignment[1];
            
            self.#viewer.setHorizontalAlignment(horizontalAlignment);
            self.#viewer.setVerticalAlignment(verticalAlignment);
            
            self.updateGeneratedURL();
        });
        
        interfaceHideChannel.addEventListener("change", function() {
            self.#viewer.setChannelHidden(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceShowSubchannels.addEventListener("change", function() {
            self.#viewer.setSubChannelsShown(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceFollowChannel.addEventListener("change", function() {
            self.#viewer.setChannelFollowed(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceFollowChannelName.addEventListener("change", function() {
            self.#viewer.setFollowChannelName(this.value);
            
            self.updateGeneratedURL();
        });
        
        interfaceFollowSpecificChannel.addEventListener("change", function() {
            if(this.checked) self.#viewer.setFollowChannelName(interfaceFollowChannelName.value);
            
            self.updateGeneratedURL();
        });
        
        interfaceHideStatus.addEventListener("change", function() {
            self.#viewer.setStatusHidden(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceHideAwayMessage.addEventListener("change", function() {
            self.#viewer.setAwayMessageHidden(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceChannelMode.addEventListener("change", function() {
            const mode = this.value;
            let channelName = interfaceChannelName.value;
            
            if(mode === "by_name" && channelName === "" && interfaceChannelList.options.length > 0) {
                channelName = interfaceChannelList.options[0].value;
                interfaceChannelName.value = channelName;
                interfaceChannelList.value = channelName;
            }
            
            //@ts-ignore
            self.#viewer.setChannelSelectMode(mode, {name: channelName});
            self.#viewer.refreshViewer();
            
            self.updateGeneratedURL();
        });
        
        interfaceChannelList.addEventListener("change", function() {
            self.updateGeneratedURL();
        });
        
        interfaceOnlyTalking.addEventListener("change", function() {
            self.#viewer.setSilentClientsHidden(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceShowAvatars.addEventListener("change", function() {
            self.#viewer.setAvatarsShown(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceHideEmpty.addEventListener("change", function() {
            self.#viewer.setEmptyChannelsHidden(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceShowSpacers.addEventListener("change", function() {
            self.#viewer.setSpacersShown(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceHideLocalClient.addEventListener("change", function() {
            self.#viewer.setLocalClientHidden(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceDisableLocalClientColor.addEventListener("change", function() {
            self.#viewer.setLocalClientColorEnabled(!this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceShowQueryClients.addEventListener("change", function() {
            self.#viewer.setQueryClientsShown(this.checked);
            
            self.updateGeneratedURL();
        });
        
        interfaceScaleSlider.addEventListener("input", function() {
            const scale = Number.parseFloat(this.value);
            
            if(isNaN(scale)) return;
            
            self.#viewer.setScale(scale);
            self.#viewer.updateViewer();
            
            self.updateGeneratedURL();
        });
        
        interfaceScale.addEventListener("input", function() {
            const scale = Number.parseFloat(this.value);
            
            if(isNaN(scale)) return;
            
            self.#viewer.setScale(Number.parseFloat(this.value));
            self.#viewer.updateViewer();
            
            self.updateGeneratedURL();
        });
    }
    
    updateGeneratedURL() {
        /**@type {string[]} */
        const urlComponents = [];
        
        if(interfaceUseCustomId.checked && interfaceCustomAppId.value !== "") urlComponents.push(`custom_id=${interfaceCustomAppId.value}`);
        if(interfaceAppPort.value !== "5899") urlComponents.push(`app_port=${interfaceAppPort.value}`);
        urlComponents.push(`display=${interfaceDisplayMode.value}`);
        urlComponents.push(`mode=${this.#viewer.getMode()}`);
        urlComponents.push(`server=${this.#viewer.getServerSelectMode()}`);
        if(this.#viewer.getServerSelectMode() === "by_name") urlComponents.push(`server_options=${JSON.stringify(this.#viewer.getServerSelectModeOptions())}`);
        urlComponents.push(`align=${this.#viewer.getHorizontalAlignment()}-${this.#viewer.getVerticalAlignment()}`);
        if(this.#viewer.getMode() === "channel" && this.#viewer.getChannelSelectMode() !== "local") urlComponents.push(`channel=${this.#viewer.getChannelSelectMode()}`);
        if(this.#viewer.getMode() === "channel" && this.#viewer.getChannelSelectMode() === "by_name") urlComponents.push(`channel_options=${JSON.stringify(this.#viewer.getChannelSelectModeOptions())}`);
        if(this.#viewer.getMode() === "channel" && this.#viewer.isChannelHidden()) urlComponents.push(`hide_channel`);
        if(this.#viewer.getMode() === "channel" && this.#viewer.isSubChannelsShown()) urlComponents.push(`show_subchannels`);
        if(this.#viewer.getMode() === "tree" && this.#viewer.isChannelFollowed()) urlComponents.push(`follow_channel`);
        if(this.#viewer.getMode() === "tree" && this.#viewer.isSpecificChannelFollowed()) urlComponents.push(`follow_channel_name=${this.#viewer.getFollowChannelName()}`);
        if(this.#viewer.isStatusHidden()) urlComponents.push("hide_status");
        if(this.#viewer.isAwayMessageHidden()) urlComponents.push("hide_away_message");
        if(this.#viewer.isSilentClientsHidden()) urlComponents.push("only_talking");
        if(this.#viewer.isAvatarsShown()) urlComponents.push("show_avatars");
        if(this.#viewer.isEmptyChannelsHidden()) urlComponents.push("hide_empty");
        if(this.#viewer.isSpacersShown()) urlComponents.push("show_spacers");
        if(this.#viewer.isLocalClientHidden()) urlComponents.push("hide_local_client");
        if(!this.#viewer.isLocalClientHidden() && !this.#viewer.isLocalClientColorEnabled()) urlComponents.push("disable_local_client_color");
        if(this.#viewer.isQueryClientsShown()) urlComponents.push("show_query_clients");
        if(this.#viewer.getScale() !== 1) urlComponents.push(`scale=${this.#viewer.getScale()}`);
        
        //Build URL
        
        let url = location.origin + "?";
        
        url += urlComponents.join("&");
        
        interfaceGeneratedUrl.textContent = encodeURI(url);
    }
    
    /**
     * 
     * @param {Server} server The Server to register
     */
    #registerServer(server) {
        const self = this;
        
        for(const existingOption of interfaceServerList.options) {
            if(existingOption.value === server.getName()) return;//Prevent duplicates
        }
        
        const option = document.createElement("option");
        option.value = server.getName();
        option.textContent = server.getName();
        
        interfaceServerList.appendChild(option);
        
        server.getRootChannel().onSubChannelAdd(function() {
            self.#populateChannelList();
        });
        
        server.getRootChannel().onSubChannelRemove(function() {
            self.#populateChannelList();
        });
        
        this.#populateChannelList();
    }
    
    #populateChannelList() {
        const server = this.#viewer.getServer();
        if(!server) return;
        
        const channelNames = [];
        const collectChannels = function(channel) {
            channelNames.push(channel.getDisplayName());
            for(const subChannel of channel.getSubChannels()) {
                collectChannels(subChannel);
            }
        };
        collectChannels(server.getRootChannel());
        
        const populateSelect = function(select) {
            const previousValue = select.value;
            select.innerHTML = "";
            
            for(const name of channelNames) {
                const option = document.createElement("option");
                option.value = name;
                option.textContent = name;
                select.appendChild(option);
            }
            
            //Re-select previously selected name if it exists
            if(previousValue !== "") {
                for(const option of select.options) {
                    if(option.value === previousValue) {
                        select.value = option.value;
                        break;
                    }
                }
            }
        };
        
        populateSelect(interfaceChannelList);
    }
    
    getViewer() {
        return this.#viewer;
    }
    
    show() {
        interfaceDiv.classList.add("active");
    }
    
    hide() {
        interfaceDiv.classList.remove("active");
    }
}