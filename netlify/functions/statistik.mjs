
import admin from "firebase-admin";

export const config = {
    path: "/.netlify/functions/statistik",
    rateLimit: {
        windowLimit: 30,
        windowSize: 60,
        aggregateBy: ["ip", "domain"]
    }
};

export default async (request) => {

    if (request.method !== "POST") {
        return new Response(null, { status: 405 });
    }

    if (request.headers.get("origin") !==
        "https://gitarre-verstehen.netlify.app") {
        return new Response(null, { status: 403 });
    }

    try {
        const { type, file } = await request.json();

        let counter;

        if (type === "pageview") {
            counter = "seitenaufrufe";
        } else if (
            type === "download" &&
            typeof file === "string" &&
            /^(lektion-\d{2}|begleitbuch-\d{2}-\d{2})\.pdf$/.test(file)
        ) {
            counter = "downloads/" + file.replace(/\.pdf$/, "");
        } else {
            return new Response(null, { status: 400 });
        }
        console.log("Firebase-Konfiguration:", {
    databaseURL: Boolean(process.env.FIREBASE_DATABASE_URL),
    serviceAccount: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT)
});

        if (!admin.apps.length) {
            admin.initializeApp({
                credential: admin.credential.cert(
                    JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
                ),
                databaseURL: process.env.FIREBASE_DATABASE_URL
            });
        }

        const date = new Intl.DateTimeFormat("sv-SE", {
            timeZone: "Europe/Berlin"
        }).format(new Date());

        const ref = admin.database()
            .ref(`statistik/${date}/${counter}`);

        await ref.transaction(value => (value || 0) + 1);

        return new Response(null, { status: 204 });

    } catch (error) {
        console.error("Statistikfehler:", error.name, error.code || "unknown");
        return new Response(null, { status: 500 });
    }
};
