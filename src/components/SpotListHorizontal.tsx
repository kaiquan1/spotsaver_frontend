import React, {useEffect, useState} from 'react';
import {ScrollView, StyleSheet, ActivityIndicator, Text, View} from 'react-native';
import SpotCard, {Restaurant} from './SpotCard';
import {API_KEY} from '../../key';
import {
  requestLocationPermission,
  calculateDistance,
} from '../utils/locationUtils';
import {processCategories} from '../utils/categoryUtils';

interface Location {
  latitude: number;
  longitude: number;
}

interface SpotListHorizontalProps {
  restaurantType?: string;
  radius?: number;
  refetch?: boolean;
}

const SpotListHorizontal: React.FC<SpotListHorizontalProps> = ({
  restaurantType = 'restaurant',
  radius = 5000,
  refetch = false,
}) => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [location, setLocation] = useState<Location | null>(null);
  const [locationError, setLocationError] = useState<boolean>(false);

  const apiKey = API_KEY;

  useEffect(() => {
    const getLocation = () => {
      requestLocationPermission(
        position => {
          setLocation(position);
          setLocationError(false);
        },
        () => {
          setLoading(false);
          setLocationError(true);
        },
      );
    };

    getLocation();
  }, [refetch]);

  useEffect(() => {
    if (location) {
      const fetchRestaurants = async () => {
        try {
          setLoading(true);
          const {latitude, longitude} = location;
          const endpoint = `https://places.googleapis.com/v1/places:searchNearby?key=${apiKey}`;
          const payload = {
            locationRestriction: {
              circle: {
                center: {latitude, longitude},
                radius,
              },
            },
            includedTypes: [restaurantType],
            maxResultCount: 10,
          };

          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-FieldMask':
                'places.id,places.name,places.displayName,places.photos,places.formattedAddress,places.priceRange,places.rating,places.types,places.location',
            },
            body: JSON.stringify(payload),
          });
          const data = await response.json();
          const results = (await data.places) || [];

          const mappedRestaurants: Restaurant[] = await Promise.all(
            results.map(async (place: any) => {
              const loc = place.geometry
                ? place.geometry.location
                : place.location;
              const placeLat = Number(loc.lat || loc.latitude);
              const placeLng = Number(loc.lng || loc.longitude);
              const distance = calculateDistance(
                latitude,
                longitude,
                placeLat,
                placeLng,
              );
              const finalCategories = processCategories(place.types);

              // Get photo URL directly from the photos array
              let imageUrl = 'https://placehold.co/300x200';
              if (place.photos && place.photos.length > 0 && place.photos[0].name) {
                imageUrl = `https://places.googleapis.com/v1/${place.photos[0].name}/media?maxHeightPx=400&maxWidthPx=400&key=${apiKey}`;
              }

              return {
                id: place.id,
                name: place.displayName?.text || place.name,
                categories: finalCategories,
                distance: distance.toFixed(1),
                rating: Number.isInteger(place.rating)
                  ? place.rating.toFixed(1)
                  : place.rating,
                price_range: '', // This is kept for backward compatibility
                priceRange: place.priceRange,
                imageUrl,
              };
            }),
          );
          // Sort the restaurants by distance
          const sortedRestaurants = mappedRestaurants.sort(
            (a, b) => Number(a.distance) - Number(b.distance),
          );
          setRestaurants(sortedRestaurants);
        } catch (error) {
          console.error('Error fetching restaurants:', error);
        } finally {
          setLoading(false);
        }
      };

      fetchRestaurants();
    }
  }, [location, restaurantType, radius, refetch, apiKey]);

  if (loading) {
    return <ActivityIndicator size="large" color="#FF6B00" />;
  }

  if (locationError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>
          Failed to obtain your current location, please try again
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={true}
      contentContainerStyle={styles.container}
      style={{paddingBottom: 8}}>
      {restaurants.map(restaurant => (
        <SpotCard key={restaurant.id} restaurant={restaurant} />
      ))}
    </ScrollView>
  );
};

export default SpotListHorizontal;

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 8,
  },
  errorContainer: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    color: '#FF6B00',
    fontSize: 16,
    textAlign: 'center',
  },
});
