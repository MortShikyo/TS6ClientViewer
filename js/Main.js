//@ts-check
import App from "./App.js";
import { getApiKeyLocalStorageKeyByEnvironment, getEnvironment, isLocal} from "./EnvironmentChecker.js";
import Interface from "./interface/Interface.js";
import {logger}from "./Logger.js";
import {registerServiceWorker} from "./ServiceWorkerRegisterer.js";
import Handler from "./ts/Handler.js";
import {getParam,getParamBoolean, getParamFloat, getParamInt, isParamSet} from "./UrlParamReader.js";
import {getOrDefault} from "./Utils.js";
import Viewer from "./viewer/Viewer.js";
import UserConfig from "./viewer/UserConfig.js";
import AvatarResolver from "./viewer/AvatarResolver.js";

const DEFAULT_APP_PORT = 5899;

async function main(){
	registerServiceWorker();

    const overlayMode =location.pathname === "/overlay";
    if(overlayMode){
        document.body.classList.add("overlay_mode");
    }

    const obsMode = getParamBoolean("obs");
    if(obsMode){
		document.body.classList.add("obs_mode");
    }

    const environment = getEnvironment();
    document.body.classList.add(`environment_${environment}`);

    let customIdSuffix = getParam("custom_id");
    if(isLocal()){
        if(customIdSuffix){
            customIdSuffix +="-local";
        }else{
            customIdSuffix ="local";
        }
    }

    const app = App.load(environment,customIdSuffix);
    logger.log({message:"App has been loaded.",app:app.toObject()});

    const apiKeyStorageKey = getApiKeyLocalStorageKeyByEnvironment(environment,customIdSuffix);
    let apiKey = localStorage.getItem(apiKeyStorageKey);
    const apiPort = getOrDefault(getParamInt("app_port"),DEFAULT_APP_PORT);
    const handler = new Handler(apiKey,apiPort,app);

    showViewer(app,handler,apiPort);
    try{
		apiKey = await handler.connect();
    }catch{
        try{
            apiKey = await handler.connectWithoutAPIKey();
        }catch{
            logger.error("Could not connect.");
        }
    }

    if(apiKey){
        localStorage.setItem(apiKeyStorageKey,apiKey);
    }
}


function showViewer(app,handler,apiPort){

    const serverSelectMode = getOrDefault(getParam("server"),"active");
    const serverSelectModeOptions =JSON.parse(getOrDefault(getParam("server_options"),"{}"));
    const viewerOptions = {
        mode: "channel",
        serverSelectMode: serverSelectMode,
        serverSelectModeOptions: serverSelectModeOptions,
        scale: getOrDefault(getParamFloat( "scale"),1),
        horizontalAlignment:"start",
        verticalAlignment:"top",

        localClientColorEnabled:true,
        channelHidden: false,
        silentClientsHidden:false,
        statusHidden:false,
        avatarsShown:true,
        spacersShown:false,
        emptyChannelsHidden:false,
        queryClientsShown:false,
        channelFollowed:false,
        followChannelName:"",
        awayMessageHidden:false,
        subChannelsShown:false,
        localClientHidden:false,
        channelSelectMode: "local",
        channelSelectModeOptions: {}
    };
    const viewer =new Viewer(handler,viewerOptions);

    viewer.updateSelectedServer();

    if(app.isInterfaceShown()){        
		const ui = new Interface( handler,viewer,
				{
                    customId:getParam("custom_id"),
                    appPort:apiPort,
                    ...viewerOptions
                });
        ui.show();
        window.UI =ui;
    }
	setupOverlaySettings(viewer);
	setupAvatarManager(viewer);
}

function setupOverlaySettings(
    viewer){
    const viewerElement = document.getElementById("viewer");

    const reactive = document.getElementById("reactive_mode");
    const names =document.getElementById("show_names");
    const avatarSize =document.getElementById("avatar_size");
    const darkTheme = document.getElementById("dark_theme");

    function apply(){
        viewerElement?.classList.toggle("png_reactive",reactive?.checked);
        viewerElement?.classList.toggle("hide_names",names&&!names.checked);
        document.documentElement.style.setProperty("--avatar-size",`${Number(avatarSize?.value)||220}px`);
        if(darkTheme) {
            document.body.classList.toggle("light", !darkTheme.checked);
        }
    }

    try{
        const saved = JSON.parse(localStorage.getItem("overlay_settings")||"{}");
        reactive.checked =saved.reactive??true;
        names.checked =saved.names??true;
        avatarSize.value =saved.avatarSize??220;
        if(darkTheme) darkTheme.checked = saved.darkTheme !== false;
    }catch{}
    [
        reactive,
        names,
        avatarSize,
        darkTheme
    ].forEach(x =>x?.addEventListener("input",apply));
    apply();
}
async function setupAvatarManager(viewer){
    await UserConfig.load();

    let users = UserConfig.config.users??{};
    let global = UserConfig.config.global??{};
    const select = document.getElementById("avatar_user");
    const display = document.getElementById("avatar_display_name");
    const idle = document.getElementById("avatar_idle");
    const talking = document.getElementById("avatar_talking");
	
	const idleFile = document.getElementById("avatar_idle_file");
	const talkingFile = document.getElementById("avatar_talking_file");
	const idleDrop = document.getElementById("avatar_idle_drop");
	const talkingDrop = document.getElementById("avatar_talking_drop");
	const idlePreview = document.getElementById("avatar_idle_preview");
	const talkingPreview = document.getElementById("avatar_talking_preview");
    const hideSelf = document.getElementById("hide_self");
    const save = document.getElementById("save_avatar_settings");
    const scan = document.getElementById("avatar_scan");
    const search = document.getElementById("avatar_search");
    const exportBtn = document.getElementById("avatar_export");
    const importBtn = document.getElementById("avatar_import");
    const importFile = document.getElementById("avatar_import_file");
    const myNicknameInput = document.getElementById("my_nickname");

    function populateUsers(filter = "") {
        select.innerHTML = "<option>Select user</option>";
        const sorted = Object.keys(users).sort();
        for(const nickname of sorted) {
            if(filter && !nickname.toLowerCase().includes(filter.toLowerCase())) continue;
            const option = document.createElement("option");
            option.value = nickname;
            option.textContent = nickname;
            select.appendChild(option);
        }
    }

    async function saveConfig() {
        const payload = {
            global: UserConfig.config.global ?? {},
            users: UserConfig.config.users ?? {}
        };
        const response = await fetch("/save-config", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if(!response.ok) throw new Error("Save config failed");
    }

    function ensureUser(nickname) {
        if(users[nickname]) return false;
        users[nickname] = {
            enabled: true,
            displayName: nickname,
            idle: "",
            talking: "",
            showAvatar: true
        };
        return true;
    }

    async function clearCacheForUser(nickname) {
        if (!('caches' in window)) return;
        try {
            const keys = await caches.keys();
            const paths = [
                `/avatars/${nickname.toLowerCase()}/idle.png`,
                `/avatars/${nickname.toLowerCase()}/talking.png`,
                `/config/users.json`
            ];
            for (const key of keys) {
                const cache = await caches.open(key);
                await Promise.all(paths.map(p => cache.delete(p)));
            }
        } catch(e) {
            console.warn("Cache clear failed (non-critical):", e);
        }
    }

    // --- CROP MODAL ---
    const cropModal = document.getElementById("crop_modal");
    const cropImage = document.getElementById("crop_image");
    const cropSelection = document.getElementById("crop_selection");
    const cropHandle = document.getElementById("crop_handle");
    const cropApply = document.getElementById("crop_apply");
    const cropCancel = document.getElementById("crop_cancel");

    let cropTargetKey = null;
    let cropOrigFile = null;
    let cropX = 0, cropY = 0, cropSize = 100;
    let cropDragMode = null;
    let cropDragStartX = 0, cropDragStartY = 0;
    let cropDragOrigX = 0, cropDragOrigY = 0, cropDragOrigSize = 100;

    function getCropScale() {
        return {
            sx: cropImage.naturalWidth / cropImage.clientWidth,
            sy: cropImage.naturalHeight / cropImage.clientHeight
        };
    }

    function updateCropUI() {
        const { sx, sy } = getCropScale();
        cropSelection.style.left = (cropX / sx) + "px";
        cropSelection.style.top = (cropY / sy) + "px";
        cropSelection.style.width = (cropSize / sx) + "px";
        cropSelection.style.height = (cropSize / sy) + "px";
    }

    function openCropModal(file, targetKey) {
        cropTargetKey = targetKey;
        cropOrigFile = file;
        const url = URL.createObjectURL(file);
        cropImage.onload = function() {
            const size = Math.min(cropImage.naturalWidth, cropImage.naturalHeight);
            cropX = (cropImage.naturalWidth - size) / 2;
            cropY = (cropImage.naturalHeight - size) / 2;
            cropSize = size;
            updateCropUI();
            cropModal.classList.remove("hidden");
        };
        cropImage.src = url;
    }

    function closeCropModal() {
        cropModal.classList.add("hidden");
        cropImage.src = "";
        cropTargetKey = null;
        cropOrigFile = null;
        cropDragMode = null;
    }

    function applyCrop() {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        canvas.width = cropSize;
        canvas.height = cropSize;
        ctx.drawImage(cropImage, cropX, cropY, cropSize, cropSize, 0, 0, cropSize, cropSize);

        canvas.toBlob(function(blob) {
            if(!blob) return;
            const ext = cropOrigFile.name.split('.').pop() || 'png';
            const croppedFile = new File([blob], `cropped_${cropTargetKey}.${ext}`, { type: blob.type });

            const preview = cropTargetKey === 'idle' ? idlePreview : talkingPreview;
            const storeKey = '_cropped' + (cropTargetKey === 'idle' ? 'Idle' : 'Talking');
            window[storeKey] = croppedFile;

            if(preview) preview.src = URL.createObjectURL(blob);
            closeCropModal();
        }, cropOrigFile.type || 'image/png');
    }

    function startCropDrag(mode, clientX, clientY) {
        cropDragMode = mode;
        cropDragStartX = clientX;
        cropDragStartY = clientY;
        cropDragOrigX = cropX;
        cropDragOrigY = cropY;
        cropDragOrigSize = cropSize;
    }

    function moveCropDrag(clientX, clientY) {
        if(!cropDragMode) return;
        const { sx, sy } = getCropScale();
        const dx = (clientX - cropDragStartX) * sx;
        const dy = (clientY - cropDragStartY) * sy;

        if(cropDragMode === 'move') {
            cropX = Math.max(0, Math.min(cropImage.naturalWidth - cropSize, cropDragOrigX + dx));
            cropY = Math.max(0, Math.min(cropImage.naturalHeight - cropSize, cropDragOrigY + dy));
        } else if(cropDragMode === 'resize') {
            const ds = Math.round((dx + dy) / 2);
            const maxSize = Math.min(cropImage.naturalWidth - cropDragOrigX, cropImage.naturalHeight - cropDragOrigY);
            cropSize = Math.max(20, Math.min(maxSize, cropDragOrigSize + ds));
        }
        updateCropUI();
    }

    cropSelection.addEventListener("mousedown", function(e) {
        if(e.button !== 0) return;
        startCropDrag('move', e.clientX, e.clientY);
        e.preventDefault();
    });

    cropHandle.addEventListener("mousedown", function(e) {
        if(e.button !== 0) return;
        startCropDrag('resize', e.clientX, e.clientY);
        e.preventDefault();
        e.stopPropagation();
    });

    document.addEventListener("mousemove", function(e) {
        moveCropDrag(e.clientX, e.clientY);
    });

    document.addEventListener("mouseup", function() {
        cropDragMode = null;
    });

    cropSelection.addEventListener("touchstart", function(e) {
        const touch = e.touches[0];
        startCropDrag('move', touch.clientX, touch.clientY);
        e.preventDefault();
    }, {passive: false});

    cropHandle.addEventListener("touchstart", function(e) {
        const touch = e.touches[0];
        startCropDrag('resize', touch.clientX, touch.clientY);
        e.preventDefault();
        e.stopPropagation();
    }, {passive: false});

    document.addEventListener("touchmove", function(e) {
        const touch = e.touches[0];
        moveCropDrag(touch.clientX, touch.clientY);
        e.preventDefault();
    }, {passive: false});

    document.addEventListener("touchend", function() {
        cropDragMode = null;
    });

    cropApply.addEventListener("click", applyCrop);
    cropCancel.addEventListener("click", closeCropModal);

    // --- FILE HANDLING ---

    function updatePreview(input, preview) {
        if(!input || !preview) return;
        const file = input.files?.[0];
        if(file) {
            preview.src = URL.createObjectURL(file);
            return;
        }
        preview.removeAttribute("src");
    }

    function bindDrop(drop, target, input) {
        const targetKey = target === idle ? 'idle' : 'talking';

        drop.addEventListener("dragover", e => {
            e.preventDefault();
            drop.classList.add("drag");
        });

        drop.addEventListener("dragleave", () => {
            drop.classList.remove("drag");
        });

        drop.addEventListener("drop", e => {
            e.preventDefault();
            drop.classList.remove("drag");
            const file = e.dataTransfer.files?.[0];
            if(!file) return;
            openCropModal(file, targetKey);
        });

        input.addEventListener("change", () => {
            const file = input.files?.[0];
            if(!file) return;
            openCropModal(file, targetKey);
        });
    }

    bindDrop(idleDrop, idle, idleFile);
    bindDrop(talkingDrop, talking, talkingFile);
	
    hideSelf.checked = global.hideSelf??false;
    if(myNicknameInput) myNicknameInput.value = global.myNickname??"";
    viewer.setMyNickname(global.myNickname);

    populateUsers();

	async function refreshViewer(){

		UserConfig.loaded = false;
		AvatarResolver.config = null;
		await UserConfig.load();
		await AvatarResolver.reload();

		// Refresh references to the new config objects
		users = UserConfig.config.users ?? {};
		global = UserConfig.config.global ?? {};
		
		// Add cache-busting timestamps to avatar URLs to force reload
		const timestamp = Date.now();
		for(const nickname in UserConfig.config.users){
			const user = UserConfig.config.users[nickname];
			if(user.idle && !user.idle.includes("?")){
				user.idle += `?t=${timestamp}`;
			}
			if(user.talking && !user.talking.includes("?")){
				user.talking += `?t=${timestamp}`;
			}
		}
		
		// Also add timestamps to AvatarResolver config
		if(AvatarResolver.config && AvatarResolver.config.users){
			for(const nickname in AvatarResolver.config.users){
				const user = AvatarResolver.config.users[nickname];
				if(user.idle && !user.idle.includes("?")){
					user.idle += `?t=${timestamp}`;
				}
				if(user.talking && !user.talking.includes("?")){
					user.talking += `?t=${timestamp}`;
				}
			}
		}
		
		try {
			const oldServer = viewer.getServer();
			viewer.updateSelectedServer();
			const newServer = viewer.getServer();
			// updateSelectedServer calls refreshViewer internally via
			// setServer if the server changed, so only call it manually
			// when the server stayed the same and we just need fresh data.
			if (newServer && oldServer === newServer) {
				viewer.refreshViewer();
			}
		} catch(err) {
			console.warn("Viewer refresh skipped (not connected to TS):", err);
		}
		loadUser();

		// Update myNickname field from config
		if(myNicknameInput) myNicknameInput.value = global.myNickname??"";
	}

    function loadUser(){
        const user = users[select.value];

        if(!user){
            return;
        }

        if(display) display.value = user.displayName??"";
        if(idle) idle.value = user.idle??"";
        if(talking) talking.value = user.talking??"";
        if(idlePreview) idlePreview.src = user.idle??"";
        if(talkingPreview) talkingPreview.src = user.talking??"";
	}

    // --- AUTO DETECT ---
    const handler = viewer.getHandler();
    if(handler) {
        handler.onClientConnect(function(client) {
            const nickname = client.getNickname();
            if(!nickname) return;
            if(ensureUser(nickname)) {
                populateUsers(search?.value || "");
                saveConfig().catch(err => console.error("Auto-save failed:", err));
            }
        });
    }

    // --- SCAN SERVER ---
    if(scan) {
        scan.addEventListener("click", function() {
            const server = viewer.getServer();
            if(!server) {
                alert("No server connected.");
                return;
            }
            const allClients = server.getAllClients();
            let added = 0;
            for(const client of allClients) {
                const nickname = client.getNickname();
                if(!nickname) continue;
                if(ensureUser(nickname)) added++;
            }
            if(added > 0) {
                populateUsers(search?.value || "");
                saveConfig().catch(err => console.error("Save after scan failed:", err));
                alert(`Found ${added} new user(s).`);
            } else {
                alert("No new users found.");
            }
        });
    }

    // --- SEARCH ---
    if(search) {
        search.addEventListener("input", function() {
            populateUsers(this.value);
        });
    }

    // --- EXPORT ---
    if(exportBtn) {
        exportBtn.addEventListener("click", function() {
            const payload = {
                global: UserConfig.config.global ?? {},
                users: UserConfig.config.users ?? {}
            };
            const blob = new Blob([JSON.stringify(payload, null, 4)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "avatar_config.json";
            a.click();
            URL.revokeObjectURL(url);
        });
    }

    // --- IMPORT ---
    if(importBtn && importFile) {
        importBtn.addEventListener("click", function() {
            importFile.click();
        });
        importFile.addEventListener("change", async function() {
            const file = this.files?.[0];
            if(!file) return;
            try {
                const text = await file.text();
                const imported = JSON.parse(text);
                if(imported.users) {
                    for(const [nickname, userData] of Object.entries(imported.users)) {
                        if(!users[nickname]) {
                            users[nickname] = userData;
                        } else {
                            Object.assign(users[nickname], userData);
                        }
                    }
                }
                if(imported.global) {
                    Object.assign(UserConfig.config.global, imported.global);
                }
                populateUsers(search?.value || "");
                await saveConfig();
                await refreshViewer();
                alert("Config imported successfully.");
            } catch(err) {
                alert(`Import failed: ${err.message}`);
            }
            this.value = "";
        });
    }

    // --- HIDE SELF LIVE ---
    if(hideSelf) {
        hideSelf.addEventListener("change", function() {
            UserConfig.config.global.hideSelf = this.checked;
            document.dispatchEvent(new CustomEvent("userconfig:loaded"));
        });
    }

    if(myNicknameInput) {
        myNicknameInput.addEventListener("change", function() {
            const nickname = this.value || undefined;
            UserConfig.config.global.myNickname = nickname;
            viewer.setMyNickname(nickname);
            saveConfig().catch(err => console.error("myNickname save failed:", err));
            if(viewer.getMode() === "channel" && viewer.getChannelSelectMode() === "local") {
                viewer.refreshViewer();
            }
            document.dispatchEvent(new CustomEvent("userconfig:loaded"));
        });
    }

    select.addEventListener("change",loadUser);
	save.addEventListener("click",async ()=>{

		const nickname = select.value;
		const selected = users[nickname];

		if(!selected){
			return;
		}

		const form = new FormData();

		form.append("nickname",nickname);
		form.append("displayName",display.value);

		const idleUpload = window._croppedIdle || idleFile.files?.[0];
		if(idleUpload){
			form.append("idle", idleUpload);
		}

		const talkingUpload = window._croppedTalking || talkingFile.files?.[0];
		if(talkingUpload){
			form.append("talking", talkingUpload);
		}

		save.disabled = true;
		save.textContent = "Saving...";

		try{

			const response = await fetch("/save-avatar",{
				method:"POST",
				body:form
			});

			if(!response.ok){
				throw new Error("Save failed");
			}

        console.log("Save successful, refreshing viewer...");
            selected.displayName = display ? display.value : selected.displayName;
            global.hideSelf = hideSelf && hideSelf.checked;
            // Sync avatar URLs so saveConfig doesn't overwrite them
            const nicknameLower = nickname.toLowerCase();
            if (idleUpload) selected.idle = `/avatars/${nicknameLower}/idle.png`;
            if (talkingUpload) selected.talking = `/avatars/${nicknameLower}/talking.png`;
            // Persist config to disk before refreshViewer reloads it
            await saveConfig();
            // clear file inputs and cropped blobs after successful save
            try{ if(idleFile) idleFile.value = ""; }catch(e){}
            try{ if(talkingFile) talkingFile.value = ""; }catch(e){}
            delete window._croppedIdle;
            delete window._croppedTalking;

            // Invalidate SW cache for this user's avatars and config
            await clearCacheForUser(nickname);

            // Refresh viewer in-place (loads fresh config, creates new views)
            try {
                await refreshViewer();
            } catch(e) {
                console.warn("Viewer refresh failed:", e);
            }

			save.disabled = false;
			save.textContent = "Save";

		}catch(err){

			console.error("SAVE ERROR:",err);

			save.disabled = false;
			save.textContent = "Save";

            alert(
                `Saving avatar failed:\n${err?.message ?? err}`
            );

		}

	});

	await refreshViewer();
}
main();