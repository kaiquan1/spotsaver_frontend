import { Platform, PermissionsAndroid } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export const requestLocationPermission = async (
  onSuccess: (position: { latitude: number; longitude: number }) => void,
  onError: () => void
) => {
  if (Platform.OS === 'android') {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location Permission',
          message: 'App needs access to your location to show nearby restaurants',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        },
      );
      if (granted === PermissionsAndroid.RESULTS.GRANTED) {
        getCurrentLocation(onSuccess, onError);
      } else {
        console.log('Location permission denied');
        onError();
      }
    } catch (err) {
      console.warn(err);
      onError();
    }
  } else {
    getCurrentLocation(onSuccess, onError);
  }
};

export const getCurrentLocation = (
  onSuccess: (position: { latitude: number; longitude: number }) => void,
  onError: () => void
) => {
  Geolocation.getCurrentPosition(
    position => {
      const { latitude, longitude } = position.coords;
      onSuccess({ latitude, longitude });
    },
    error => {
      console.error('Error getting location: ', error);
      onError();
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
  );
};

export const calculateDistance = (
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number => {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const toRad = (deg: number): number => (deg * Math.PI) / 180;
