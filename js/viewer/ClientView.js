//@ts-check
import Client from "../ts/Client.js";
import ChannelView from "./ChannelView.js";
import View from "./View.js";
import Viewer from "./Viewer.js";
import AvatarResolver from "./AvatarResolver.js";
console.log("AvatarResolver loaded",AvatarResolver);
import UserConfig from "./UserConfig.js";

const CLIENT_STATUSES = [
    "hardware_muted",
    "mic_muted",
    "sound_muted",
    "away",
    "away_and_sound_muted",
    "not_talking",
    "talking",
    "muted_local",
];

export default class ClientView extends View {
    #channelView;
    
    #client;
    /**@type {HTMLDivElement | undefined} */
    #element;
    
    /**@type {HTMLDivElement | undefined} */
    #nicknameElement;
    
    /**@type {string | undefined} */
    #currentStatus;
    
    /**@type {Map<string, HTMLDivElement>} */
    #statusElements = new Map();
    
    /**@type {HTMLDivElement | undefined} */
    #awayMessageElement;
    
    /**
     * 
     * @param {Viewer} viewer The Viewer
     * @param {ChannelView} channelView The Channel View this Client View is in
     * @param {Client} client The Client
     */
    constructor(viewer, channelView, client) {
        super(viewer);
        
        this.#channelView = channelView;
        this.#client = client;
        
        this.#registerEvents();
    }
    
    #registerEvents() {
        // Load user config and refresh view when it changes
        UserConfig.load();
        document.addEventListener("userconfig:loaded", async () => {
            // refresh display name and avatar when user config is (re)loaded
            const user = UserConfig.getUser(this.#client.getNickname());
            const global = UserConfig.getGlobal();

            if(this.#nicknameElement){
                this.#nicknameElement.textContent = user?.displayName ?? this.#client.getNickname();
            }

            if(this.#element){
                await AvatarResolver.load();
                const avatar = AvatarResolver.getAvatar(this.#client.getNickname(), this.#client.isTalking());
                if(avatar && user?.showAvatar !== false){
                    this.#element.classList.add("has_avatar");
                    this.#element.style.setProperty("--avatar", `url("${avatar}")`);
                } else if(this.#client.getAvatarUrl()) {
                    this.#element.classList.add("has_avatar");
                    this.#element.style.setProperty("--avatar", `url("${this.#client.getAvatarUrl()}")`);
                }

                const isSelf = this.#client.isLocalClient() || (global.myNickname && this.#client.getNickname() === global.myNickname);
                if((user && user.enabled === false) || (global.hideSelf && isSelf)){
                    this.#element.style.display = "none";
                } else {
                    this.#element.style.display = "";
                }
            }
        });
        const self = this;
        
        this.#client.onStatusChanged(function() {
            self.updateStatus();
        });
        
	this.#client.onTalkingChange(async function(newValue){

		console.log("TALK",self.#client.getNickname(),newValue);

		await AvatarResolver.load();

		if(!self.#element)
		return;

		const avatar = AvatarResolver.getAvatar(
			self.#client.getNickname(),
			newValue
		);

		console.log("AVATAR", avatar);

		if (avatar) {
			self.#element.style.setProperty(
				"--avatar",
				`url("${avatar}")`
			);

			self.#element.classList.add("has_avatar");
		}

		self.#element.classList.toggle(
			"talking",
			newValue
		);

		self.updateStatus();

	});
		
        this.#client.onAwayChange(function(newValue, message) {
            //@ts-ignore
            self.#awayMessageElement.textContent = message;
            //@ts-ignore
            self.#awayMessageElement.classList.toggle("hidden", !newValue || message.length === 0);
        });
        
        this.#client.onNicknameChange(function(newValue) {
			//@ts-ignore
            self.#nicknameElement.textContent = newValue;
        });
        
        this.#client.onAvatarUrlChange(function(newValue) {
			//@ts-ignore
            self.#element.classList.toggle("has_avatar", newValue !== null);
			//@ts-ignore
            self.#element.style.setProperty("--avatar", `url("${newValue}")`);
        });
    }
    
    updateStatus() {
        this.#currentStatus = this.#getStatus();
        
        for(const status of CLIENT_STATUSES) {
            const statusElement = this.#statusElements.get(status);
            
            if(!statusElement) continue;
            
            statusElement.classList.toggle("hidden", status !== this.#currentStatus);
        }
        
        this.#awayMessageElement?.classList.toggle("hidden", !this.#client.isAway() || this.#client.getAwayMessage().length === 0);
        this.#element?.classList.toggle("talking", this.#currentStatus === "talking");   
        this.onTreeDisplayed();
    }
    
    #getStatus() {
        if(this.#client.isMutedLocally()) {
            return "muted_local";
        }
        if(this.#client.isAway()) {
            return this.#client.isSoundMuted() ? "away_and_sound_muted" : "away";
        }
        if(this.#client.isSoundMuted()) {
            return "sound_muted";
        }
        if(this.#client.isHardwareMuted()) {
            return "hardware_muted";
        }
        if(this.#client.isMuted()) {
            return "mic_muted";
        }
        if(this.#client.isTalking()) {
            return "talking";
        }
        
        return "not_talking";
    }
    
    getChannelView() {
        return this.#channelView;
    }
    
    getClient() {
        return this.#client;
    }
    
    getElement() {
        return this.#element;
    }
    
    createElement() {
		this.#element =document.createElement("div");
		const user =UserConfig.loaded? UserConfig.getUser(this.#client.getNickname()): null;
		const global =UserConfig.loaded? UserConfig.getGlobal(): {};
        this.#element.classList.add("client");
        this.#element.setAttribute("client-nickname", this.#client.getNickname());
        this.#element.setAttribute("client-unique-id", this.#client.getUniqueId());
        if(this.#client.getMyTeamSpeakId() != "") this.#element.setAttribute("client-myteamspeak-id", this.#client.getMyTeamSpeakId());
        if(this.#client.getCountryCode() != "") this.#element.setAttribute("client-country-code", this.#client.getCountryCode());
        
        this.#element.classList.toggle("regular_client", this.#client.getType() === 0);
        AvatarResolver.load().then(() => {
			const avatar = AvatarResolver.getAvatar(
				this.#client.getNickname(),
				this.#client.isTalking()
			);

			if(avatar&&user?.showAvatar!==false){
				this.#element.classList.add("has_avatar");
				this.#element.style.setProperty("--avatar",`url("${avatar}")`);
			} else if(this.#client.getAvatarUrl()) {
				this.#element.classList.add("has_avatar");
				this.#element.style.setProperty("--avatar",`url("${this.#client.getAvatarUrl()}")`);
			}
		});
        if(this.#client.getAvatarUrl() !== null) this.#element.style.setProperty("--avatar", `url("${this.#client.getAvatarUrl()}")`);
        const isSelf = this.#client.isLocalClient() || (global.myNickname && this.#client.getNickname() === global.myNickname);
        if(isSelf) this.#element.classList.add("self");
        
        //Custom Prefix Image intended to allow custom css to add image
        const customPrefixImageElement = document.createElement("img");
        customPrefixImageElement.classList.add("custom-prefix-image");
        this.#element.appendChild(customPrefixImageElement);
        
        for(const status of CLIENT_STATUSES) {
            const statusElement = document.createElement("div");
            statusElement.classList.add("status");
            statusElement.setAttribute("status", status);
            
            this.#statusElements.set(status, statusElement);
            
            this.#element.appendChild(statusElement);
        }
        
        this.#nicknameElement = document.createElement("div");
        this.#nicknameElement.classList.add("name");
		this.#nicknameElement.textContent =user?.displayName??this.#client.getNickname();
        
        this.#element.appendChild(this.#nicknameElement);
        
        this.#awayMessageElement = document.createElement("div");
        this.#awayMessageElement.classList.add("away_message");
        this.#awayMessageElement.textContent = `${this.#client.getAwayMessage()}`;
        
        this.#element.appendChild(this.#awayMessageElement);
        
        //Custom Suffix Image intended to allow custom css to add image
        const customSuffixImageElement = document.createElement("img");
        customSuffixImageElement.classList.add("custom-suffix-image");
        this.#element.appendChild(customSuffixImageElement);
        
        this.#element.style.setProperty("--height", `${this.#element.clientHeight}`);

	const initialAvatar = AvatarResolver.getAvatar(
		this.#client.getNickname(),
		this.#client.isTalking()
	);

	if(initialAvatar){
		this.#element.style.setProperty(
			"--avatar",
			`url("${initialAvatar}")`
		);

		this.#element.classList.add("has_avatar");
	}        
		if((user&&user.enabled===false)||(global.hideSelf&&isSelf)){
			this.#element.style.display ="none";
		}
        this.updateStatus();
        
        return this.#element;
    }
    
    onTreeDisplayed() {
        this.#element?.style.setProperty("--height", "0");
        this.#element?.style.setProperty("--height", `${this.#element.clientHeight}px`);
    }
    
    propagateViewerUpdate() {
        this.onViewerUpdate();
    }
    
    remove() {
        this.#element?.remove();
    }
}