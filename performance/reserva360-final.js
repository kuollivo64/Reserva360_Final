import http from "k6/http";
import { check, sleep } from "k6";
import exec from "k6/execution";

const baseUrl = __ENV.BASE_URL || "http://localhost:3000";
const profile = __ENV.PROFILE || "smoke";

const profiles = {
  smoke: {
    executor: "constant-vus",
    vus: 1,
    duration: "1m"
  },
  load: {
    executor: "ramping-vus",
    startVUs: 1,
    stages: [
      { duration: "1m", target: 20 },
      { duration: "3m", target: 20 },
      { duration: "1m", target: 0 }
    ]
  },
  stress: {
    executor: "ramping-vus",
    startVUs: 1,
    stages: [
      { duration: "1m", target: 10 },
      { duration: "2m", target: 20 },
      { duration: "2m", target: 30 },
      { duration: "2m", target: 40 },
      { duration: "1m", target: 0 }
    ]
  },
  spike: {
    executor: "ramping-vus",
    startVUs: 1,
    stages: [
      { duration: "50s", target: 5 },
      { duration: "10s", target: 40 },
      { duration: "40s", target: 40 },
      { duration: "10s", target: 5 },
      { duration: "50s", target: 5 },
      { duration: "20s", target: 0 }
    ]
  }
};

if (!Object.prototype.hasOwnProperty.call(profiles, profile)) {
  throw new Error(`Perfil inválido: ${profile}. Usa smoke, load, stress o spike.`);
}

export const options = {
  scenarios: {
    [profile]: profiles[profile]
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    // "http_req_duration{flow:availability}": ["p(95)<800"],
    "http_req_duration{flow:availability}": ["p(95)<0"],
    "http_req_duration{flow:booking}": ["p(95)<1500"],
    checks: ["rate>0.99"]
  }
};

export default function () {
  const roomId = `K6-${exec.scenario.iterationInTest}`;

  const availability = http.get(
    `${baseUrl}/api/inventory/rooms/${roomId}/availability`,
    {
      tags: {
        flow: "availability",
        name: "GET disponibilidad"
      }
    }
  );

  const available = check(availability, {
    "la habitación está disponible": (response) =>
      response.status === 200 &&
      response.json("roomId") === roomId &&
      response.json("available") === true
  });

  if (available) {
    const booking = http.post(
      `${baseUrl}/api/bookings/bookings`,
      JSON.stringify({
        customerName: `Prueba k6 ${roomId}`,
        roomId,
        nights: 2
      }),
      {
        headers: { "Content-Type": "application/json" },
        tags: {
          flow: "booking",
          name: "POST reserva"
        }
      }
    );

    check(booking, {
      "la reserva se confirmó": (response) =>
        response.status === 201 &&
        response.json("data.roomId") === roomId &&
        response.json("data.status") === "CONFIRMED"
    });
  }

  sleep(1);
}