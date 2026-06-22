const {
    app,
    BrowserWindow
} = require("electron");

const express =
    require("express");

const path =
    require("path");
	
const fs =
    require("fs");

const multer =
    require("multer");

function startServer(){

    const server =
        express();

    const userDataPath =
        app.getPath("userData");

    const userAvatarsPath =
        path.join(
            userDataPath,
            "avatars"
        );

    const userConfigPath =
        path.join(
            userDataPath,
            "config"
        );

    // Ensure writable directories exist
    fs.mkdirSync(
        userAvatarsPath,
        {
            recursive:true
        }
    );

    fs.mkdirSync(
        userConfigPath,
        {
            recursive:true
        }
    );

    // Copy default users.json on first run
    const targetConfigPath =
        path.join(
            userConfigPath,
            "users.json"
        );

    const defaultConfigPath =
        app.isPackaged
            ? path.join(
                process.resourcesPath,
                "config",
                "users.json"
            )
            : path.join(
                __dirname,
                "..",
                "config",
                "users.json"
            );

    if(
        !fs.existsSync(
            targetConfigPath
        )
        &&
        fs.existsSync(
            defaultConfigPath
        )
    ){
        fs.copyFileSync(
            defaultConfigPath,
            targetConfigPath
        );
    }

    const upload =
    multer({
        dest:app.getPath("temp")
    });

server.use(
    express.json()
);

// Serve writable user data first (takes priority over app.asar)
server.use(
    "/avatars",
    express.static(
        userAvatarsPath,
        {
            maxAge:0,
            etag:false,
            lastModified:false,
            setHeaders:function(res){
                res.set(
                    "Cache-Control",
                    "no-store, no-cache, must-revalidate, proxy-revalidate"
                );
                res.set(
                    "Pragma",
                    "no-cache"
                );
                res.set(
                    "Expires",
                    "0"
                );
            }
        }
    )
);

server.use(
    "/config",
    express.static(
        userConfigPath,
        {
            maxAge:0,
            etag:false,
            lastModified:false,
            setHeaders:function(res){
                res.set(
                    "Cache-Control",
                    "no-store, no-cache, must-revalidate, proxy-revalidate"
                );
                res.set(
                    "Pragma",
                    "no-cache"
                );
                res.set(
                    "Expires",
                    "0"
                );
            }
        }
    )
);

server.post(
    "/save-avatar",
    upload.fields([
        {
            name:"idle"
        },
        {
            name:"talking"
        }
    ]),
    (
        req,
        res
    )=>{

        const {
            nickname,
            displayName
        } = req.body;

        if(
            !nickname
        ){
            return res
                .status(400)
                .send();
        }

        const avatarDir =
            path.join(
                userAvatarsPath,
                nickname.toLowerCase()
            );

        fs.mkdirSync(
            avatarDir,
            {
                recursive:true
            }
        );

        const users =
            JSON.parse(
                fs.readFileSync(
                    targetConfigPath,
                    "utf8"
                )
            );

        if(
            req.files.idle?.[0]
        ){
            fs.copyFileSync(
                req.files.idle[0].path,
                path.join(
                    avatarDir,
                    "idle.png"
                )
            );

            users.users[
                nickname
            ].idle =
                `/avatars/${nickname.toLowerCase()}/idle.png`;
        }

        if(
            req.files.talking?.[0]
        ){
            fs.copyFileSync(
                req.files.talking[0].path,
                path.join(
                    avatarDir,
                    "talking.png"
                )
            );

            users.users[
                nickname
            ].talking =
                `/avatars/${nickname.toLowerCase()}/talking.png`;
        }

        users.users[
            nickname
        ].displayName =
            displayName;

        fs.writeFileSync(
            targetConfigPath,
            JSON.stringify(
                users,
                null,
                4
            )
        );

        res.send(
            {
                ok:true
            }
        );

    }
);

server.post(
    "/save-config",
    express.json(),
    (
        req,
        res
    )=>{

        fs.writeFileSync(
            targetConfigPath,
            JSON.stringify(
                req.body,
                null,
                4
            )
        );

        res.send(
            {
                ok:true
            }
        );

    }
);

    server.use(
        express.static(
            path.join(
                __dirname,
                ".."
            )
        )
    );

    server.get(
        "/overlay",
        (
            req,
            res
        ) => {

            res.sendFile(
                path.join(
                    __dirname,
                    "..",
                    "index.html"
                )
            );

        }
    );

    server.listen(
        8080,
        () => {

            console.log(
                "Server running: http://localhost:8080"
            );

            createWindow();

        }
    );

}

function createWindow(){

    const window =
        new BrowserWindow({

            width:1400,
            height:900,

            autoHideMenuBar:false,

            frame:true,

            transparent:false,

            backgroundColor:
                "#181818",

            webPreferences:{
                contextIsolation:true
            }

        });

    window.loadURL(
        "http://localhost:8080"
    );

}

app.whenReady().then(
    startServer
);

app.on(
    "window-all-closed",
    () => {

        if(
            process.platform
            !==
            "darwin"
        ){
            app.quit();
        }

    }
);