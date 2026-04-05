import React, {useState, useEffect, useMemo, useCallback, useRef} from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Text,
  TouchableOpacity,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import Mapbox, { Logger, Camera } from '@rnmapbox/maps';
import {Restaurant} from '../components/SpotCard';
import SpotCard from '../components/SpotCard';
import {API_KEY, MAPBOX_ACCESS_TOKEN} from '../../key';
import {
  requestLocationPermission,
  calculateDistance
} from '../utils/locationUtils';
import { processCategories } from '../utils/categoryUtils';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { Feature } from 'geojson';

// Initialize Mapbox
Mapbox.setAccessToken(MAPBOX_ACCESS_TOKEN);

// Disable Mapbox Telemetry Logs if desired (optional)
Logger.setLogCallback(log => {
  const { level, message } = log;
  // Filter out telemetry messages, log warnings and errors
  if (
    message.match(/^Mapbox Telemetry.*$/) ||
    level === 'warning' ||
    level === 'error'
  ) {
    return true; // Keep the log
  }
  return false; // Filter out other info/debug logs
});

// Extend the Restaurant interface to include location and optional displayName
interface RestaurantWithLocation extends Restaurant {
  location: {
    latitude: number;
    longitude: number;
  };
  displayName?: { // Make displayName optional from Google Places API
    text: string;
    languageCode?: string;
  };
}

// Memoized RestaurantMarker component with Label and Pin Icon
const RestaurantMarker = React.memo(({restaurant, onPress}: {restaurant: RestaurantWithLocation, onPress: () => void}) => {
  const coordinate = useMemo(() => [
    Number(restaurant.location.longitude),
    Number(restaurant.location.latitude),
  ], [restaurant.location.longitude, restaurant.location.latitude]);

  const labelText = restaurant.displayName?.text || restaurant.name;

  return (
    <Mapbox.MarkerView
      id={restaurant.id}
      coordinate={coordinate}
      allowOverlap={true}
      anchor={{ x: 0.5, y: 1 }} // Anchor pin bottom-center
    >
      <TouchableOpacity onPress={onPress} style={styles.markerTouchableContainer}>
        {/* Label with wrapping and truncation */}
        <Text style={styles.markerLabel} numberOfLines={2} ellipsizeMode="tail">
          {labelText}
        </Text>
        <View style={styles.restaurantMarkerContainer}> 
          {/* Updated Icon: orange location pin */}
          <Ionicons name="location" size={30} color="orange" /> 
        </View>
      </TouchableOpacity>
    </Mapbox.MarkerView>
  );
});

// --- Helper Function to Calculate Offset Location ---
const calculateOffsetLocation = (
  latitude: number,
  longitude: number,
  distanceMeters: number,
  bearingDegrees: number,
): { latitude: number; longitude: number } => {
  const earthRadiusMeters = 6371000;
  const distRad = distanceMeters / earthRadiusMeters;
  const bearingRad = (bearingDegrees * Math.PI) / 180;

  const latRad = (latitude * Math.PI) / 180;
  const lonRad = (longitude * Math.PI) / 180;

  const newLatRad = Math.asin(
    Math.sin(latRad) * Math.cos(distRad) +
      Math.cos(latRad) * Math.sin(distRad) * Math.cos(bearingRad),
  );
  const newLonRad = lonRad + Math.atan2(
    Math.sin(bearingRad) * Math.sin(distRad) * Math.cos(latRad),
    Math.cos(distRad) - Math.sin(latRad) * Math.sin(newLatRad),
  );

  return {
    latitude: (newLatRad * 180) / Math.PI,
    longitude: (newLonRad * 180) / Math.PI,
  };
};
// -----------------------------------------------

const MapScreen = () => {
  const cameraRef = useRef<Camera>(null);

  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [restaurants, setRestaurants] = useState<RestaurantWithLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantWithLocation | null>(null);

  // Helper function to fetch places for a specific location
  const _fetchPlaces = useCallback(async (searchLocation: {
    latitude: number;
    longitude: number;
  }) => {
    const endpoint = `https://places.googleapis.com/v1/places:searchNearby?key=${API_KEY}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-FieldMask':
          'places.id,places.name,places.displayName,places.photos,places.formattedAddress,places.priceRange,places.rating,places.types,places.location',
      },
      body: JSON.stringify({
        locationRestriction: {
          circle: {
            center: searchLocation,
            radius: 1500, // Slightly smaller radius for each search
          },
        },
        includedTypes: ['restaurant'],
        maxResultCount: 20,
      }),
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  }, []);

  const searchNearbyRestaurants = useCallback(async (userLocation: {
    latitude: number;
    longitude: number;
  }) => {
    console.log('Searching near:', userLocation);
    try {
      // Define the 3 search locations: user's location, 500m North, 500m East
      const searchLocations = [
        userLocation,
        calculateOffsetLocation(userLocation.latitude, userLocation.longitude, 500, 0), // 500m North
        calculateOffsetLocation(userLocation.latitude, userLocation.longitude, 500, 90),
      ];

      const promises = searchLocations.map(loc => _fetchPlaces(loc));
      const results = await Promise.allSettled(promises);

      let allPlaces: any[] = [];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value.places) {
          console.log(`Search ${index + 1} success: ${result.value.places.length} places`);
          allPlaces = allPlaces.concat(result.value.places);
        } else if (result.status === 'rejected') {
          console.error(`Search ${index + 1} failed:`, result.reason);
        }
      });

      // Deduplicate places based on ID
      const uniquePlacesMap = new Map<string, any>();
      allPlaces.forEach(place => {
        if (place.id && !uniquePlacesMap.has(place.id)) {
          uniquePlacesMap.set(place.id, place);
        }
      });
      const uniquePlaces = Array.from(uniquePlacesMap.values());
      console.log(`Total unique places found: ${uniquePlaces.length}`);

      if (uniquePlaces.length > 0) {
        const processedRestaurants = uniquePlaces.map((place: any) => {
          const placeLat = Number(place.location.latitude);
          const placeLng = Number(place.location.longitude);
          // Calculate distance from the ORIGINAL user location
          const distance = calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            placeLat,
            placeLng
          );

          const formattedRating = Number(place.rating || 0).toFixed(1);

          return {
            id: place.id,
            name: place.displayName?.text || place.name,
            categories: processCategories(place.types || []),
            distance: distance.toFixed(1),
            rating: parseFloat(formattedRating),
            price_range: '',
            priceRange: place.priceRange,
            imageUrl: place.photos?.[0]?.name
              ? `https://places.googleapis.com/v1/${place.photos[0].name}/media?maxHeightPx=400&maxWidthPx=400&key=${API_KEY}`
              : 'https://placehold.co/300x200',
            location: place.location,
            displayName: place.displayName,
          };
        });
        setRestaurants(processedRestaurants);
      } else {
        setRestaurants([]);
      }
    } catch (error) {
      console.error('Error during multi-search restaurants:', error);
      setRestaurants([]);
    }
  }, [_fetchPlaces]);

  useEffect(() => {
    let mounted = true;

    const initializeMap = async () => {
      if (!mounted) return;
      setLoading(true);

      requestLocationPermission(
        async position => {
          if (!mounted) return;

          try {
            setLocation(position);
            setCurrentLocation(position);
            await searchNearbyRestaurants(position);
          } catch (error) {
            console.error('Error during initialization:', error);
          } finally {
            if (mounted) setLoading(false);
          }
        },
        () => {
          if (mounted) {
            setLoading(false);
            console.log('Location permission denied');
          }
        },
      );
    };

    initializeMap();

    return () => {
      mounted = false;
    };
  }, [searchNearbyRestaurants]);

  // Map press handler - Disabled moving location/searching on tap
  const handleMapPress = (_event: Feature) => {
    // No longer update location or search on map press
    // console.log('Map pressed at:', _event?.geometry?.coordinates);
  };

  const recenterMap = () => {
    if (cameraRef.current && currentLocation) {
      cameraRef.current.flyTo(
        [currentLocation.longitude, currentLocation.latitude],
        500
      );
    }
  };

  const handleMarkerPress = useCallback((restaurant: RestaurantWithLocation) => {
    setSelectedRestaurant(restaurant);
  }, []);

  const renderRestaurantMarkers = useMemo(() => {
    return restaurants.map((restaurant) => (
      <RestaurantMarker
        key={restaurant.id}
        restaurant={restaurant}
        onPress={() => handleMarkerPress(restaurant)}
      />
    ));
  }, [restaurants, handleMarkerPress]);

  const closeModal = () => {
    setSelectedRestaurant(null);
  };

  const mapCenterCoordinate = useMemo(() => {
    return location ? [location.longitude, location.latitude] : [0, 0];
  }, [location]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B00" />
      </View>
    );
  }

  if (!location) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>
          Waiting for location permission or location...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Mapbox.MapView
        style={styles.map}
        styleURL={Mapbox.StyleURL.Light}
        onPress={handleMapPress}
      >
        <Mapbox.Camera
          ref={cameraRef}
          zoomLevel={15}
          centerCoordinate={mapCenterCoordinate}
          animationMode={'flyTo'}
          animationDuration={0}
        />

        <Mapbox.MarkerView
          id="user-location"
          coordinate={mapCenterCoordinate}
          anchor={{x: 0.5, y: 0.5}}
        >
          <View style={styles.userMarkerContainer}>
            <Ionicons name="person-circle" size={30} color="blue" />
          </View>
        </Mapbox.MarkerView>

        {renderRestaurantMarkers}
      </Mapbox.MapView>

      <View style={styles.actionButtonsContainer}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={recenterMap}
        >
          <Ionicons name="locate" size={24} color="#FF6B00" />
        </TouchableOpacity>
      </View>

      <Modal
        visible={selectedRestaurant !== null}
        transparent={true}
        animationType="slide"
        onRequestClose={closeModal}>
        <TouchableWithoutFeedback onPress={closeModal}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalContent}>
                {selectedRestaurant && (
                  <SpotCard restaurant={selectedRestaurant} />
                )}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  userMarkerContainer: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  restaurantMarkerContainer: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  markerTouchableContainer: {
    alignItems: 'center',
  },
  markerLabel: {
    backgroundColor: 'white',
    color: 'black',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 2,
    fontSize: 10,
    fontWeight: 'bold',
    elevation: 1,
    textAlign: 'center',
    maxWidth: 100,
  },
  actionButtonsContainer: {
    position: 'absolute',
    right: 16,
    bottom: 16,
  },
  actionButton: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#ccc',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    width: '60%',
    maxWidth: 400,
    alignItems: 'center',
  },
});

export default MapScreen;
