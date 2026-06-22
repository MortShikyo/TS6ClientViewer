export default class UserConfig {

    static config = {
        global:{},
        users:{}
    };

    static loaded = false;

    static async load(){

        if(this.loaded)
            return;

        try{

			const response =
				await fetch(
					`/config/users.json?t=${Date.now()}`,
					{
						cache:"no-store"
					}
				);

            this.config =
                await response.json();

            // Notify listeners that the user config has been loaded/reloaded
            try{
                document.dispatchEvent(new CustomEvent("userconfig:loaded"));
            }catch(e){/* ignore if document not available */}

        }catch(err){

            console.warn(
                "users.json load failed"
            );

        }

        this.loaded = true;

    }

    static async reload(){

        this.loaded = false;
        await this.load();

    }

    static getGlobal(){

        return (
            this.config.global
            ??
            {}
        );

    }

    static getUser(
        nickname
    ){

        return (
            this.config.users?.[
                nickname
            ]
            ??
            null
        );

    }

}