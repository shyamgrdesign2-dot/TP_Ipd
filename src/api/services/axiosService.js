import axios from 'axios';
import { notification } from 'antd';
import main_config from '../../config';
import {
    PERSISTANT_STORAGE_KEY_AUTH_TOKEN,
    PERSISTANT_STORAGE_KEY_GENX_TOKEN,
    PERSISTANT_STORAGE_KEY_ZYDUS_TOKEN,
} from '../../utils/constants';
import { isReceptionistDashboard } from '../../utils/receptionistDashboard';

const instance = axios.create({
    // baseURL: config.appointment_api_url, // Replace with your API base URL
    timeout: 20000, // Set the timeout for requests
});

const getPersistedToken = (storageKey) => {
    try {
        const token = localStorage.getItem(storageKey);
        return token == null ? null : JSON.parse(token);
    } catch (error) {
        return null;
    }
};

// Request interceptor
instance.interceptors.request.use(
    (config) => {
        if (!window.navigator.onLine) {
            const error = 'Internet connection not available';
            notification.error({ key: "notification_key", message: error });
            console.log('INTEL ==> window.navigator.onLine', error)
            return Promise.reject(new Error(error));
        }
        // You can modify the request config here (e.g., add headers)
        if (config.customBaseUrl) {
            config.baseURL = config.customBaseUrl;
        }
        config.headers = config.headers || {};
        const customBaseUrl = config.customBaseUrl || "";
        const requestUrl = config.url || "";
        const token = customBaseUrl.startsWith(main_config.zydus_proxy_url) && !requestUrl.startsWith('/ictAuthProxy') ?
            getPersistedToken(PERSISTANT_STORAGE_KEY_ZYDUS_TOKEN) || getPersistedToken(PERSISTANT_STORAGE_KEY_AUTH_TOKEN)
            : getPersistedToken(PERSISTANT_STORAGE_KEY_AUTH_TOKEN);
        const genxAccessToken = getPersistedToken(PERSISTANT_STORAGE_KEY_GENX_TOKEN);
        const hasExplicitAuthorization = !!config.headers['Authorization'];
        const shouldSkipDefaultAuth =
            config.snapRxFileUpload ||
            config.ipdSnapRxGetFiles ||
            config.ipdMedicalRecordsTokenAuth ||
            hasExplicitAuthorization;

        if (token && !config.headers['api_key'] && !shouldSkipDefaultAuth) {
            config.headers['Authorization'] = `Bearer ${token}`;
        } else {
            console.log('Entry Route')
        }
        if (genxAccessToken && !config.headers['api_key'] && !config.headers['genxAccessToken']) {
            config.headers['genxAccessToken'] = genxAccessToken;
        }
        return config;
    },
    (error) => {
        // Do something with request error here
        notification.error({
            key: "notification_key",
            message: error?.response?.data?.error || error?.message || "Request failed",
        })
        return Promise.reject(error);
    }
);

// Response interceptor
instance.interceptors.response.use(
    (response) => {
        // You can modify the response data here
        if (response.data)
            return response.data;
        return response
    },
    (error) => {
        // You can handle errors globally here
        const status = error?.response?.status;
        const responseURL = error?.request?.responseURL || "";
        let notificationParam = {
            message: ''
        }

        // Remove token and redirect 
        if (status === 400 || status === 403) {
            notificationParam.message = 'Authentication Fail'
            notificationParam.description = 'Please login again'
            console.log('Entry Route')
            return error.response;
        }

        if (status === 404) {
            notificationParam.message = 'Not Found'
        }

        if (status === 500) {
            notificationParam.message = 'Internal Server Error'
        }

        if (status === 502) {
            notificationParam.message = 'Bad Gateway'
        }

        if (status === 508) {
            notificationParam.message = 'Time Out'
        }

        if (status === 401) {
            // Inside the Kea receptionist iframe there is no login to fall back to:
            // the token is minted by Kea and handed in on the entry URL. Dropping it
            // would strand the receptionist on our login screen inside their
            // dashboard, so a 401 is surfaced to the caller and nothing else.
            if (
                !responseURL.startsWith(main_config.zydus_proxy_url) &&
                !responseURL.startsWith(main_config.snap_rx_api_url) &&
                !isReceptionistDashboard()
            ) {
                notificationParam.message = 'Authentication Fail'
                notificationParam.description = 'Please login again'
                // Clear localStorage before redirecting
                localStorage.removeItem(PERSISTANT_STORAGE_KEY_AUTH_TOKEN);
            }
        }

        notificationParam.key = "notification_key"
        if (!notificationParam.message) {
            notificationParam.message = error?.message || 'Request failed'
        }
        if (status !== 404 && status !== 400 && status !== 401) {
            notification.error(notificationParam)
        }
        return Promise.reject(error);
    }
);

// IPD demo patients for local design testing: dev builds only, opt-in with ?ipdMock=1 (src/pages/ipd/mock/README.md).
// eslint-disable-next-line global-require
if (process.env.NODE_ENV === 'development') require('../../pages/ipd/mock/ipdMockInterceptor').installIpdMock(instance, axios);

export default instance;
