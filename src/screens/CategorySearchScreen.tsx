import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  Text,
  Modal,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Ionicons from 'react-native-vector-icons/Ionicons';
import SpotCardVertical from '../components/SpotCardVertical';
import {Restaurant} from '../components/SpotCard';
import {API_KEY} from '../../key';
import {
  requestLocationPermission,
  calculateDistance,
} from '../utils/locationUtils';
import {processCategories} from '../utils/categoryUtils';
import {RouteProp, useRoute, useNavigation} from '@react-navigation/native';
import {RootStackParamList} from '../navigation/AppNavigator';

type CategorySearchScreenRouteProp = RouteProp<
  RootStackParamList,
  'CategorySearch'
>;

const CategorySearchScreen = () => {
  const route = useRoute<CategorySearchScreenRouteProp>();
  const navigation = useNavigation();
  const {category} = route.params;
  const [searchQuery, setSearchQuery] = useState('');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [showSortModal, setShowSortModal] = useState(false);
  const [sortBy, setSortBy] = useState<'distance' | 'rating' | 'price'>('distance');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const fetchNearbyPlaces = useCallback(
    async (userLocation: {latitude: number; longitude: number}) => {
      setLoading(true);
      try {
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
                center: userLocation,
                radius: 10000,
              },
            },
            includedTypes: [category],
            maxResultCount: 20,
          }),
        });
        const data = await response.json();
        processResults(data.places, userLocation);
      } catch (error) {
        console.error('Error fetching nearby places:', error);
      } finally {
        setLoading(false);
      }
    },
    [category],
  );

  useEffect(() => {
    requestLocationPermission(
      position => {
        setLocation(position);
        fetchNearbyPlaces(position);
      },
      () => {
        setLoading(false);
        setRestaurants([]);
      },
    );
  }, [fetchNearbyPlaces]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    requestLocationPermission(
      position => {
        setLocation(position);
        fetchNearbyPlaces(position).finally(() => {
          setRefreshing(false);
        });
      },
      () => {
        setRefreshing(false);
        setRestaurants([]);
      },
    );
  }, [fetchNearbyPlaces]);

  const handleSearch = async () => {
    if (!location || !searchQuery.trim()) return;

    setLoading(true);
    try {
      const endpoint = 'https://places.googleapis.com/v1/places:searchText';
      const formattedQuery = searchQuery
        .trim()
        .toLowerCase()
        .endsWith('restaurant')
        ? searchQuery.trim()
        : `${searchQuery.trim()} restaurant`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': API_KEY,
          'X-Goog-FieldMask':
            'places.id,places.name,places.displayName,places.photos,places.formattedAddress,places.priceRange,places.rating,places.types,places.location',
        },
        body: JSON.stringify({
          textQuery: formattedQuery,
          includedType: category,
        }),
      });
      const data = await response.json();
      processResults(data.places, location);
    } catch (error) {
      console.error('Error searching places:', error);
    } finally {
      setLoading(false);
    }
  };

  const processResults = async (
    places: any[],
    userLocation: {latitude: number; longitude: number},
  ) => {
    const processedRestaurants = await Promise.all(
      (places || []).map(async (place: any) => {
        const loc = place.location;
        const placeLat = Number(loc.lat || loc.latitude);
        const placeLng = Number(loc.lng || loc.longitude);
        const distance = calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          placeLat,
          placeLng,
        );

        let imageUrl = 'https://placehold.co/300x200';
        if (place.id && place.photos?.[0]?.name) {
          imageUrl = `https://places.googleapis.com/v1/${place.photos[0].name}/media?maxHeightPx=400&maxWidthPx=400&key=${API_KEY}`;
        }

        return {
          id: place.id,
          name: place.displayName?.text || place.name,
          categories: processCategories(place.types),
          distance: distance.toFixed(1),
          rating: place.rating?.toFixed(1) || '0.0',
          price_range: '',
          priceRange: place.priceRange,
          imageUrl,
        };
      }),
    );

    setRestaurants(
      processedRestaurants.sort(
        (a, b) => Number(a.distance) - Number(b.distance),
      ),
    );
  };

  const handleSortPress = () => {
    setShowSortModal(true);
  };

  const handleSortOptionPress = (option: 'distance' | 'rating' | 'price') => {
    if (option === sortBy) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortDirection('asc');
    }
    setSortBy(option);
    setShowSortModal(false);
  };

  const sortRestaurants = () => {
    const sorted = [...restaurants];
    switch (sortBy) {
      case 'rating':
        sorted.sort((a, b) => {
          const ratingA = Number(a.rating);
          const ratingB = Number(b.rating);
          return sortDirection === 'asc' ? ratingA - ratingB : ratingB - ratingA;
        });
        break;
      case 'price':
        sorted.sort((a, b) => {
          const aHasPrice = a.priceRange?.startPrice?.units !== undefined;
          const bHasPrice = b.priceRange?.startPrice?.units !== undefined;

          if (aHasPrice && bHasPrice) {
            const aPrice = Number(a.priceRange!.startPrice.units);
            const bPrice = Number(b.priceRange!.startPrice.units);
            return sortDirection === 'asc' ? aPrice - bPrice : bPrice - aPrice;
          }
          if (aHasPrice) return -1;
          if (bHasPrice) return 1;
          return 0;
        });
        break;
      case 'distance':
      default:
        sorted.sort((a, b) => {
          const distanceA = Number(a.distance);
          const distanceB = Number(b.distance);
          return sortDirection === 'asc' ? distanceA - distanceB : distanceB - distanceA;
        });
        break;
    }
    setRestaurants(sorted);
  };

  useEffect(() => {
    sortRestaurants();
  }, [sortBy, sortDirection]);

  const formatCategoryName = (category: string) => {
    return category
      .split('_')
      .filter(word => word !== 'restaurant')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {formatCategoryName(category)} Spots
        </Text>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search within category..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={handleSearch}
        />
        <TouchableOpacity onPress={handleSearch} style={styles.searchButton}>
          <Ionicons name="search" size={24} color="#333" />
        </TouchableOpacity>
      </View>

      <LinearGradient colors={['#FFC38C', '#FF9B7B']} style={styles.container}>
        {loading ? (
          <ActivityIndicator
            size="large"
            color="#FF6B00"
            style={styles.loader}
          />
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor="#fff"
                titleColor="#fff"
              />
            }>
            <View style={styles.actionButtonsContainer}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleSortPress}>
                <Ionicons name="swap-vertical" size={20} color="#333" />
                <Text style={styles.actionButtonText}>Sort</Text>
              </TouchableOpacity>
            </View>

            {restaurants.length === 0 ? (
              <View style={styles.noResultsContainer}>
                <Text style={styles.noResultsText}>No results found</Text>
                <Text style={styles.noResultsSubtext}>
                  Try searching for something else
                </Text>
              </View>
            ) : (
              restaurants.map(restaurant => (
                <SpotCardVertical key={restaurant.id} restaurant={restaurant} />
              ))
            )}
          </ScrollView>
        )}
      </LinearGradient>

      <Modal
        visible={showSortModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowSortModal(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowSortModal(false)}>
          <View style={styles.sortModalContent}>
            <TouchableOpacity
              style={styles.sortOption}
              onPress={() => handleSortOptionPress('rating')}>
              <Ionicons name="star" size={20} color="#333" />
              <Text style={styles.sortOptionText}>Rating</Text>
              {sortBy === 'rating' && (
                <Ionicons
                  name={sortDirection === 'asc' ? 'arrow-up' : 'arrow-down'}
                  size={16}
                  color="#FF9700"
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sortOption}
              onPress={() => handleSortOptionPress('distance')}>
              <Ionicons name="location" size={20} color="#333" />
              <Text style={styles.sortOptionText}>Distance</Text>
              {sortBy === 'distance' && (
                <Ionicons
                  name={sortDirection === 'asc' ? 'arrow-up' : 'arrow-down'}
                  size={16}
                  color="#FF9700"
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sortOption}
              onPress={() => handleSortOptionPress('price')}>
              <Ionicons name="pricetag" size={20} color="#333" />
              <Text style={styles.sortOptionText}>Price Range</Text>
              {sortBy === 'price' && (
                <Ionicons
                  name={sortDirection === 'asc' ? 'arrow-up' : 'arrow-down'}
                  size={16}
                  color="#FF9700"
                />
              )}
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  backButton: {
    marginRight: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  searchContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchInput: {
    flex: 1,
    height: 40,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    paddingHorizontal: 16,
    marginRight: 8,
  },
  searchButton: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 40,
  },
  scrollContent: {
    paddingVertical: 8,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 12,
  },
  actionButtonText: {
    marginLeft: 6,
    color: '#333',
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sortModalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    width: '80%',
    maxWidth: 300,
  },
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  sortOptionText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#333',
  },
  noResultsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 40,
  },
  noResultsText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  noResultsSubtext: {
    fontSize: 14,
    color: '#666',
  },
});

export default CategorySearchScreen;
