// import { spawn } from "child_process";

// const sessions = new Map();
// let nextPort = 9000;

// function getFreePort() {
//   return nextPort++;
// }

// export function startSession(userId) {
//   if (sessions.has(userId)) {
//     return sessions.get(userId);
//   }

//   const playerPort = getFreePort();
//   const streamerPort = playerPort + 1000;

//   console.log(`🚀 Starting session for ${userId}`);
//   console.log(`🎥 player_port=${playerPort}, streamer_port=${streamerPort}`);

//   // ✅ Start signalling server correctly
//   const signalling = spawn(
//   "npm",
//   [
//     "start",
//     "-w",
//     "@epicgames-ps/wilbur",
//     "--",
//     "--serve",
//     "--http_address=0.0.0.0",
//     `--player_port=${playerPort}`,
//     `--streamer_port=${streamerPort}`,
//     "--SFU",
//     "--https_redirect=false",
//   ],
//   {
//     cwd: "C:/PSInfra",
//     stdio: "inherit",
//     shell: true,
//   }
// );

//   // ✅ Start Unreal
//   const unreal = spawn(
//     `"C:/unreal_projects/Social1 - Copy (2)/Windows/Social1.exe"`,
//     [
//       "-Log",
//       "-AudioMixer",
//       "-Windowed",
//       "-ResX=1280",
//       "-ResY=720",
//       `-PixelStreamingURL=ws://127.0.0.1:${streamerPort}`,
//       `-UserId=${userId}`,
//     ],
//     { stdio: "inherit", shell: true }
//   );

//   const session = {
//     userId,
//     playerPort,
//     streamerPort,
//     signalling,
//     unreal,
//   };

//   sessions.set(userId, session);

//   console.log(`🌐 URL → http://10.22.22.174:${playerPort}/player.html`);

//   return session;
// }

// sessionManager.js
import { spawn } from "child_process";

const sessions = new Map(); // ✅ ADD THIS
let nextHttpPort = 8080;
let nextWsPort = 8888;

const IS_VERCEL = !!process.env.VERCEL;

export function startSession(userId) {
  if (sessions.has(userId)) {
    console.log(`[SessionManager] Reusing existing session for ${userId}`);
    return sessions.get(userId);
  }

  // On Vercel (serverless) we cannot spawn local processes; return a stub
  if (IS_VERCEL) {
    const stub = {
      userId,
      httpPort: 0,
      wsPort: 0,
      wilburPid: null,
      uePid: null,
      createdAt: new Date(),
      stub: true,
    };
    sessions.set(userId, stub);
    return stub;
  }

  const httpPort = nextHttpPort++;
  const wsPort = nextWsPort++;

  // 1️⃣ Start Wilbur
  const wilbur = spawn(
    "npm.cmd",
    [
      "start",
      "-w",
      "@epicgames-ps/wilbur",
      "--",
      "--serve",
      `--http_port=${httpPort}`,
      `--streamer_port=${wsPort}`,
      "--public_ip=127.0.0.1",
    ],
    {
      cwd: "C:/PSInfra",
      detached: true,
      stdio: "ignore",
      shell: true,
    }
  );

  wilbur.unref();

  // 2️⃣ Create session object FIRST
  const session = {
    userId,
    httpPort,
    wsPort,
    wilburPid: wilbur.pid,
    uePid: null,              // 👈 important
    createdAt: new Date(),
  };

  sessions.set(userId, session);

  // 3️⃣ Start Unreal AFTER Wilbur boots
  setTimeout(() => {
    const ue = spawn(
      "F:/unreal_projects/Social1_2/Windows/Social1.exe",
      [
        "-log",
        "-PixelStreamingIP=127.0.0.1",
        `-PixelStreamingPort=${wsPort}`,
        "-Windowed",
        "-ResX=960",
        "-ResY=540",
        "-ExecCmds=open 127.0.0.1",
        `-UserEmail=${userId}`,
      ],
      { detached: true, stdio: "ignore" }
    );

    ue.unref();

    // ✅ Update existing session safely
    session.uePid = ue.pid;
    console.log(`[SessionManager] UE started for ${userId}, pid=${ue.pid}`);
  }, 2500);

  return session;
}


/**
 * Stop and clean up a session
 */

export function stopSession(userId) {
  const session = sessions.get(userId);
  if (!session) return;

  try {
    if (session.uePid) process.kill(session.uePid);
    if (session.wilburPid) process.kill(session.wilburPid);
  } catch (err) {
    console.error("[SessionManager] Cleanup error:", err);
  }

  sessions.delete(userId);
}

/**
 * Get session info
 */
export function getSession(userId) {
  return sessions.get(userId) || null;
}
