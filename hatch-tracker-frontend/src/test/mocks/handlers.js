
import { http, HttpResponse } from "msw";


export const handlers = [

    // Mock Spring Boot health endpoint

    http.get("/api/health", () => {

        return HttpResponse.json({

            application: "Hatch_Tracker",

            backend: "UP",

            database: "CONNECTED"

        });

    })

];
