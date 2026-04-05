import {Linking, ToastAndroid, Platform, Alert} from 'react-native';
import {NavigationContainerRef} from '@react-navigation/native';
import {RootStackParamList} from '../navigation/AppNavigator';
import {API_KEY} from '../../key';
import {getCurrentLocation, calculateDistance} from './locationUtils';

type LocationData = {
  latitude: number;
  longitude: number;
  name?: string;
};

type PlaceResult = {
  name: string;
  place_id: string;
  location: {
    latitude: number;
    longitude: number;
  };
};

// Reference to the navigation container
let navigationRef: NavigationContainerRef<RootStackParamList> | null = null;

// Set navigation reference
export const setNavigationRef = (
  ref: NavigationContainerRef<RootStackParamList> | null,
) => {
  console.log('Setting navigation ref:', ref ? 'Provided' : 'Null');
  navigationRef = ref;

  // Check if we have stored deep link data when navigation becomes available
  if (ref) {
    checkStoredDeepLink();
  }
};

// Parse geo: URI format - handles various geo URI formats
const parseGeoUri = (uri: string): LocationData | null => {
  try {
    console.log('Parsing geo URI (raw):', uri);

    // Debug log to see exactly what we're working with
    const uriComponents = uri.split(':');
    console.log('URI components:', uriComponents);

    // Handle case where the URI might have been encoded or malformed
    let cleanUri = uri;
    if (uri.includes('%')) {
      try {
        // Try to decode if it contains encoded characters
        cleanUri = decodeURIComponent(uri);
        console.log('Decoded URI:', cleanUri);
      } catch (decodeError) {
        console.error('Error decoding URI:', decodeError);
      }
    }

    // Standard format: geo:latitude,longitude
    const standardGeoPattern = /^geo:([-\d.]+),([-\d.]+)(?:[^0-9]+(.*)?)?/;
    const standardMatch = cleanUri.match(standardGeoPattern);

    console.log('Standard geo format match:', standardMatch);

    if (standardMatch) {
      const [, latStr, lngStr, query] = standardMatch;
      return {
        latitude: parseFloat(latStr),
        longitude: parseFloat(lngStr),
        name: query || undefined,
      };
    }

    // Handle format geo:?q=address&center=lat,lng or geo:0,0?q=address&center=lat,lng
    // Extract center param with more flexibility
    console.log('Trying to match center pattern');
    const centerPattern = /center=(-?\d+\.?\d*),(-?\d+\.?\d*)/i;
    const centerMatch = cleanUri.match(centerPattern);

    console.log('Center pattern match:', centerMatch);

    if (centerMatch) {
      const [, latStr, lngStr] = centerMatch;

      // Extract address/name from q parameter if present
      let name;
      const qParamMatch = cleanUri.match(/[?&]q=([^&]+)/);
      console.log('Q param match:', qParamMatch);

      if (qParamMatch && qParamMatch[1]) {
        name = decodeURIComponent(qParamMatch[1]).split('&')[0];
      }

      console.log('Parsed from center pattern:', {
        latitude: parseFloat(latStr),
        longitude: parseFloat(lngStr),
        name,
      });

      return {
        latitude: parseFloat(latStr),
        longitude: parseFloat(lngStr),
        name: name,
      };
    }

    // Try to extract coordinates from q parameter directly
    console.log('Trying to match q lat/lng pattern');
    const qLatLngPattern = /[?&]q=(-?\d+\.?\d*),(-?\d+\.?\d*)/;
    const qLatLngMatch = cleanUri.match(qLatLngPattern);

    console.log('Q lat/lng pattern match:', qLatLngMatch);

    if (qLatLngMatch) {
      const [, latStr, lngStr] = qLatLngMatch;
      console.log('Parsed from q pattern:', {
        latitude: parseFloat(latStr),
        longitude: parseFloat(lngStr),
      });

      return {
        latitude: parseFloat(latStr),
        longitude: parseFloat(lngStr),
      };
    }

    // Last resort - try to find ANY coordinates in the string
    console.log('Trying to find any coordinates in the string');
    const anyCoordinatesPattern = /(-?\d+\.\d+),\s*(-?\d+\.\d+)/;
    const anyCoordinatesMatch = cleanUri.match(anyCoordinatesPattern);

    console.log('Any coordinates match:', anyCoordinatesMatch);

    if (anyCoordinatesMatch) {
      const [, latStr, lngStr] = anyCoordinatesMatch;
      console.log('Parsed from generic pattern:', {
        latitude: parseFloat(latStr),
        longitude: parseFloat(lngStr),
      });

      return {
        latitude: parseFloat(latStr),
        longitude: parseFloat(lngStr),
      };
    }

    console.log('Failed to parse geo URI:', cleanUri);
    return null;
  } catch (error) {
    console.error('Error parsing geo URI:', error);
    return null;
  }
};

// Parse Google Maps URL format
const parseGoogleMapsUrl = (url: string): LocationData | null => {
  try {
    // Support for maps.google.com URLs
    const urlObj = new URL(url);
    const params = new URLSearchParams(urlObj.search);

    // Check for ?q=lat,lng format
    const q = params.get('q');
    if (q) {
      const latLngMatch = q.match(/([-\d.]+),([-\d.]+)/);
      if (latLngMatch) {
        const [, latStr, lngStr] = latLngMatch;
        return {
          latitude: parseFloat(latStr),
          longitude: parseFloat(lngStr),
          name: q.replace(latLngMatch[0], '').trim() || undefined,
        };
      }

      // If q doesn't contain coordinates but is a name
      if (params.get('center')) {
        const center = params.get('center')?.split(',');
        if (center && center.length >= 2) {
          return {
            latitude: parseFloat(center[0]),
            longitude: parseFloat(center[1]),
            name: q,
          };
        }
      }
    }

    // Check for direct lat,lng params
    const lat = params.get('lat') || params.get('latitude');
    const lng = params.get('lng') || params.get('longitude');
    if (lat && lng) {
      return {
        latitude: parseFloat(lat),
        longitude: parseFloat(lng),
        name: params.get('q') || undefined,
      };
    }

    return null;
  } catch (error) {
    console.error('Error parsing Google Maps URL:', error);
    return null;
  }
};

// Search for nearby places using Google Places API
const searchNearbyPlaces = async (
  latitude: number,
  longitude: number,
): Promise<PlaceResult | null> => {
  try {
    console.log(`Searching nearby places at: ${latitude}, ${longitude}`);
    const response = await fetch(
      'https://places.googleapis.com/v1/places:searchNearby',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': API_KEY,
          'X-Goog-FieldMask': 'places.displayName,places.id,places.location',
        },
        body: JSON.stringify({
          includedTypes: ['restaurant'],
          maxResultCount: 1,
          locationRestriction: {
            circle: {
              center: {
                latitude: latitude,
                longitude: longitude,
              },
              radius: 50.0,
            },
          },
        }),
      },
    );

    if (!response.ok) {
      console.error('Places API error:', await response.text());
      return null;
    }

    const data = await response.json();
    console.log('Places API response:', data);

    if (data.places && data.places.length > 0) {
      const place = data.places[0];
      return {
        name: place.displayName?.text || 'Unknown Place',
        place_id: place.id,
        location: {
          latitude: place.location?.latitude,
          longitude: place.location?.longitude,
        },
      };
    }

    return null;
  } catch (error) {
    console.error('Error searching nearby places:', error);
    return null;
  }
};

// Show toast or alert based on platform
const showToast = (message: string) => {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT);
  } else {
    Alert.alert('Notice', message);
  }
};

// Handle incoming links
export const handleLocationDeepLink = async (url: string): Promise<boolean> => {
  console.log('Received deep link:', url);

  let locationData: LocationData | null = null;

  ToastAndroid.show('Fetching location, please wait...', ToastAndroid.LONG);

  try {
    // Parse different URL formats
    if (url.startsWith('geo:')) {
      locationData = parseGeoUri(url);
    } else if (url.includes('maps.google.com')) {
      locationData = parseGoogleMapsUrl(url);
    } else {
      // Try to handle other URI formats or potentially malformed URIs
      console.log('Unrecognized URI format, attempting to extract coordinates');

      // Look for any coordinates in the URL
      const coordinatesPattern = /(-?\d+\.\d+),\s*(-?\d+\.\d+)/;
      const coordinatesMatch = url.match(coordinatesPattern);

      if (coordinatesMatch) {
        console.log('Found coordinates in URL:', coordinatesMatch);
        locationData = {
          latitude: parseFloat(coordinatesMatch[1]),
          longitude: parseFloat(coordinatesMatch[2]),
        };
      }
    }

    console.log('Parsed location data:', locationData);
    console.log('Navigation ref status:', navigationRef ? 'Available' : 'Null');

    if (locationData) {
      // Store the location data for delayed navigation if needed
      storeDeepLinkData(locationData);

      if (navigationRef) {
        return await navigateToLocation(locationData);
      } else {
        console.log(
          'Navigation reference is null, location data stored for when navigation is ready',
        );
        return true; // Return true because we've handled the deep link by storing it
      }
    } else {
      console.error('Failed to parse location data from URI');
    }
  } catch (error) {
    console.error('Error handling location deep link:', error);
  }

  return false;
};

// Store deep link data for delayed navigation
let storedLocationData: LocationData | null = null;

const storeDeepLinkData = (locationData: LocationData) => {
  console.log('Storing deep link data for delayed navigation:', locationData);
  storedLocationData = locationData;
};

// Check if there's stored location data and navigate if possible
export const checkStoredDeepLink = () => {
  console.log(
    'Checking for stored deep link data, navigationRef:',
    navigationRef ? 'Available' : 'Null',
  );

  if (storedLocationData && navigationRef) {
    console.log('Found stored location data, attempting navigation');
    navigateToLocation(storedLocationData).catch(error => {
      console.error('Error navigating to stored location:', error);
    });
    storedLocationData = null; // Clear stored data after navigation attempt
  }
};

// Navigate to location with extracted data
const navigateToLocation = async (
  locationData: LocationData,
): Promise<boolean> => {
  if (!navigationRef) {
    console.error('Navigation reference is null in navigateToLocation');
    return false;
  }

  try {
    // Search for a nearby place using the parsed coordinates
    console.log('Searching for nearby places');
    const placeResult = await searchNearbyPlaces(
      locationData.latitude,
      locationData.longitude,
    );

    // If no place is found, show toast and return
    if (!placeResult) {
      console.log('No nearby places found');
      showToast('No spot found at this location');
      return false;
    }

    // Get user's current location to calculate distance
    try {
      getCurrentLocation(
        userLocation => {
          const distanceInKm = calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            locationData.latitude,
            locationData.longitude,
          );

          const formattedDistance = formatDistance(distanceInKm);

          console.log('Found nearby place:', placeResult);
          console.log('Distance to place:', formattedDistance);

          // Navigate to the spot details screen with the place information and distance
          if (navigationRef) {
            navigationRef.navigate('SpotDetailsScreen', {
              place: {
                place_id: placeResult.place_id,
                name: placeResult.name,
                distance: formattedDistance,
              },
            });
          }
        },
        () => {
          // Handle location error - navigate without distance
          console.log(
            'Could not get user location, navigating without distance',
          );
          navigateWithoutDistance(locationData, placeResult);
        },
      );

      return true;
    } catch (locationError) {
      console.error('Error getting user location:', locationError);
      // Navigate without distance information
      return navigateWithoutDistance(locationData, placeResult);
    }
  } catch (error) {
    console.error('Error in navigateToLocation:', error);
    showToast('Failed to process location');
    return false;
  }
};

// Helper function to navigate without distance information
const navigateWithoutDistance = (
  locationData: LocationData,
  placeResult: PlaceResult | null,
): boolean => {
  // Check if navigation reference is available
  if (!navigationRef) {
    console.error('Navigation reference is null in navigateWithoutDistance');
    return false;
  }

  try {
    // Create the navigation parameters
    const params = {
      place: placeResult
        ? {
            place_id: placeResult.place_id,
            name: placeResult.name,
            distance: '',
          }
        : {
            place_id: `geo_${locationData.latitude}_${locationData.longitude}`,
            name: locationData.name || 'Shared Location',
            distance: '',
          },
    };

    navigationRef.navigate('SpotDetailsScreen', params);
    return true;
  } catch (navError) {
    console.error('Error navigating without distance:', navError);
    return false;
  }
};

// Format distance to readable string
const formatDistance = (distanceInKm: number): string => {
  return distanceInKm.toFixed(1);
};

// Initialize deep link handling
export const initializeDeepLinks = (
  setIsLoadingDeepLink?: (loading: boolean) => void,
) => {
  console.log('Initializing deep link handling');

  // Remove previous listeners if any
  try {
    const subscription = Linking.addEventListener('url', ({url}) => {
      console.log('Received deep link event while app was open:', url);
      if (setIsLoadingDeepLink) {
        setIsLoadingDeepLink(true);
      }
      handleLocationDeepLink(url).finally(() => {
        if (setIsLoadingDeepLink) {
          setIsLoadingDeepLink(false);
        }
      });
    });

    // Return cleanup function
    return () => {
      console.log('Cleaning up deep link listener');
      subscription.remove();
    };
  } catch (error) {
    console.error('Error setting up deep link listener:', error);
    if (setIsLoadingDeepLink) {
      setIsLoadingDeepLink(false);
    }
  }

  // Handle the case when the app is opened from a deep link
  Linking.getInitialURL()
    .then(url => {
      if (url) {
        console.log('App was opened from deep link:', url);
        if (setIsLoadingDeepLink) {
          setIsLoadingDeepLink(true);
        }
        handleLocationDeepLink(url).finally(() => {
          if (setIsLoadingDeepLink) {
            setIsLoadingDeepLink(false);
          }
        });
      } else {
        console.log('No initial deep link URL');
        if (setIsLoadingDeepLink) {
          setIsLoadingDeepLink(false);
        }
      }
    })
    .catch(err => {
      console.error('Error getting initial URL:', err);
      if (setIsLoadingDeepLink) {
        setIsLoadingDeepLink(false);
      }
    });
};
