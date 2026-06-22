export default class AvatarResolver {

    static config = null;

    static async load(){

        if(this.config)
            return;

		const response =
			await fetch(
				`/config/users.json?t=${Date.now()}`,
				{
					cache:"no-store"
				}
			);

        this.config =
            await response.json();

    }
	
	static async reload(){

		this.config = null;
		await this.load();
	}

    static getGlobal(){

        return (
            this.config?.global
            ??
            {}
        );

    }

    static getUser(
        nickname
    ){

        return this
            .config
            ?.users
            ?.[nickname];

    }

    static getAvatar(
        nickname,
        talking
    ){

        const user =
            this.getUser(
                nickname
            );

        if(
            !user
            ||
            !user.enabled
            ||
            !user.showAvatar
        ){
            return null;
        }

        return talking
            ? user.talking
            : user.idle;

    }

    static getDisplayName(
        nickname
    ){

        return (
            this
            .getUser(
                nickname
            )
            ?.displayName
        )
        ??
        nickname;

    }

}