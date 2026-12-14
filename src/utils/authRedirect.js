const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

const getCurrentLocation = () => {
  if (typeof window === "undefined") return null;
  return window.location;
};

export const isLocalHostname = (hostname) => LOCAL_HOSTNAMES.has(hostname);

export const buildCentralAuthRedirectUrl = (
  ssoUrl,
  deviceType,
  currentLocation = getCurrentLocation()
) => {
  if (!ssoUrl) return ssoUrl;

  const fallbackUrl = () => {
    if (!deviceType) return ssoUrl;
    const separator = ssoUrl.includes("?") ? "&" : "?";
    return `${ssoUrl}${separator}device_type=${encodeURIComponent(deviceType)}`;
  };

  try {
    const redirectUrl = new URL(ssoUrl, currentLocation?.origin);

    if (currentLocation && isLocalHostname(currentLocation.hostname)) {
      redirectUrl.protocol = currentLocation.protocol;
      redirectUrl.host = currentLocation.host;
    }

    if (deviceType) {
      redirectUrl.searchParams.set("device_type", deviceType);
    }

    return redirectUrl.toString();
  } catch (error) {
    return fallbackUrl();
  }
};
