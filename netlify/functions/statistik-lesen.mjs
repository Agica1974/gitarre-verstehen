
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { getAuth } from "firebase-admin/auth";

export default async (request) => {

    if (request.method !== "GET") {
        return new Response(null, { status: 405 });
    }

    try {
        const authorization = request.headers.get("authorization");

        if (!authorization?.startsWith("Bearer ")) {
            return new Response(null, { status: 401 });
        }

        const token = authorization.slice(7);

        const app = getApps().length
            ? getApps()[0]
            : initializeApp({
                credential: cert(
                    JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
                ),
                databaseURL: process.env.FIREBASE_DATABASE_URL
            });

        let user;

       try {
            user = await getAuth(app).verifyIdToken(token);
        } catch (error) {
            console.error("Token-Prüfung fehlgeschlagen:",
                error.name,
                error.code
            );

            return new Response(null, { status: 401 });
        }

        if (!process.env.ADMIN_UID ||
            user.uid !== process.env.ADMIN_UID) {
            return new Response(null, { status: 403 });
        }

        const snapshot = await getDatabase(app)
            .ref("statistik")
            .once("value");

        return new Response(
            JSON.stringify(snapshot.val() || {}),
            {
                status: 200,
                headers: {
                    "Content-Type": "application/json",
                    "Cache-Control": "no-store"
                }
            }
        );

    } catch (error) {
        console.error(
            "Statistik-Lesefehler:",
            error.name,
            error.code || "unknown"
        );

        return new Response(null, { status: 500 });
        
    }
};
