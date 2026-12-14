import config from "../../../config";
import ipdApi from "./ipdApiClient";

const baseUrl = { customBaseUrl: config.ipd_api_url };

const ApiPermissions = {};

ApiPermissions.getMatrix = function () {
  return ipdApi.get("/permissions/matrix", baseUrl);
};

export default ApiPermissions;
