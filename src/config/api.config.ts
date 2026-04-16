import { Platform } from 'react-native';

const DEV_API_URL = 'http://10.0.2.2:8000'; //http://192.168.0.9:8000
const PROD_API_URL = 'https://spotsaver-backend.onrender.com';

// On Android, localhost and 127.0.0.1 refer to the device itself, not your computer
// For Android emulator, use 10.0.2.2 instead of localhost
const getApiUrl = () => {
  if (__DEV__) {
    if (Platform.OS === 'android') {
      // Use your computer's local IP address for development
      return DEV_API_URL;
    }
    return DEV_API_URL;
  }
  // Use production URL for release builds
  return PROD_API_URL;
};

export const API_URL = getApiUrl();
