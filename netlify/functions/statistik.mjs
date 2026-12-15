
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";

export const config = {
    path: "/.netlify/functions/statistik",
    rateLimit: {
        windowLimit: 30,
        windowSize: 60,
        aggregateBy: ["ip", "domain"]
    }
};

export default async (request) => {
    
    console.log("Node.js-Laufzeit:", process.version);

    if (request.method !== "POST") {
        return new Response(null, { status: 405 });
    }

    if (request.headers.get("origin") !==
        "https://gitarre-verstehen.netlify.app") {
        return new Response(null, { status: 403 });
    }

    let phase = "Anfrage";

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

        phase = "Konfiguration";

        const databaseURL = process.env.FIREBASE_DATABASE_URL;
        const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;

        if (!databaseURL || !serviceAccount) {
            throw new Error("Konfiguration fehlt");
        }

        phase = "JSON-Verarbeitung";

        const credentials = JSON.parse(serviceAccount);

        phase = "Firebase-Initialisierung";

        const app = getApps().length
            ? getApps()[0]
            : initializeApp({
                credential: cert(credentials),
                databaseURL: databaseURL
            });

        phase = "Datenbankverbindung";

        const db = getDatabase(app);

        const date = new Intl.DateTimeFormat("sv-SE", {
            timeZone: "Europe/Berlin"
        }).format(new Date());

        const ref = db.ref(`statistik/${date}/${counter}`);

        phase = "Zaehler aktualisieren";

        await ref.transaction(value => (value || 0) + 1);

        console.log("Statistik erfolgreich:", counter);

        return new Response(null, { status: 204 });

    } catch (error) {
        console.error(
            "Statistikfehler:",
            phase,
            error.name,
            error.code || "unknown"
        );

        return new Response(null, { status: 500 });
    }
};
