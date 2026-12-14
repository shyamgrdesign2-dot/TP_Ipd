import { buildCentralAuthRedirectUrl } from "./authRedirect";

const localLocation = {
  origin: "http://localhost:3000",
  protocol: "http:",
  host: "localhost:3000",
  hostname: "localhost",
};

const uatLocation = {
  origin: "https://pm-uat-doctor-portal.tatvacare.in",
  protocol: "https:",
  host: "pm-uat-doctor-portal.tatvacare.in",
  hostname: "pm-uat-doctor-portal.tatvacare.in",
};

describe("buildCentralAuthRedirectUrl", () => {
  test("keeps central auth redirects on the current local origin", () => {
    const url = buildCentralAuthRedirectUrl(
      "https://pm-uat-doctor-portal.tatvacare.in/?authToken=abc&redirectTo=ipd/inPatients",
      "desktop",
      localLocation
    );

    expect(url).toBe(
      "http://localhost:3000/?authToken=abc&redirectTo=ipd%2FinPatients&device_type=desktop"
    );
  });

  test("preserves non-local response origins", () => {
    const url = buildCentralAuthRedirectUrl(
      "https://pm-prod-doctor-portal.tatvacare.in/?authToken=abc",
      "mobile",
      uatLocation
    );

    expect(url).toBe(
      "https://pm-prod-doctor-portal.tatvacare.in/?authToken=abc&device_type=mobile"
    );
  });

  test("updates an existing device_type value", () => {
    const url = buildCentralAuthRedirectUrl(
      "https://pm-uat-doctor-portal.tatvacare.in/?authToken=abc&device_type=mobile",
      "desktop",
      localLocation
    );

    expect(url).toBe(
      "http://localhost:3000/?authToken=abc&device_type=desktop"
    );
  });
});
