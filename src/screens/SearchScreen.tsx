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
import {useRoute, useNavigation, RouteProp} from '@react-navigation/native';
import {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';

// Define params type for the screen
type SearchScreenParams = {
  refresh?: boolean;
};

// Define the TabParamList including Search params
type TabParamList = {
  Home: undefined; // Add other tabs if needed
  Search: SearchScreenParams | undefined;
  Collections: undefined;
  Profile: undefined;
  Map: undefined;
  Test: undefined;
};

// Define Route and Navigation Prop types
type SearchScreenRouteProp = RouteProp<TabParamList, 'Search'>;
type SearchScreenNavigationProp = BottomTabNavigationProp<
  TabParamList,
  'Search'
>;

const SearchScreen = () => {
  const route = useRoute<SearchScreenRouteProp>();
  const navigation = useNavigation<SearchScreenNavigationProp>();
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
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [tempSelectedCategories, setTempSelectedCategories] = useState<Set<string>>(new Set());

  const categoryGroups = {
    'Cuisine Type': [
      'afghani_restaurant',
      'african_restaurant',
      'american_restaurant',
      'asian_restaurant',
      'brazilian_restaurant',
      'chinese_restaurant',
      'french_restaurant',
      'greek_restaurant',
      'indian_restaurant',
      'indonesian_restaurant',
      'italian_restaurant',
      'japanese_restaurant',
      'korean_restaurant',
      'lebanese_restaurant',
      'mediterranean_restaurant',
      'mexican_restaurant',
      'middle_eastern_restaurant',
      'spanish_restaurant',
      'thai_restaurant',
      'turkish_restaurant',
      'vietnamese_restaurant',
    ],
    'Dietary Preferences': [
      'vegan_restaurant',
      'vegetarian_restaurant',
    ],
    'Restaurant Type': [
      'bar_and_grill',
      'barbecue_restaurant',
      'breakfast_restaurant',
      'brunch_restaurant',
      'buffet_restaurant',
      'fine_dining_restaurant',
      'fast_food_restaurant',
      'seafood_restaurant',
      'steak_house',
    ],
    'Specialty': [
      'pizza_restaurant',
      'hamburger_restaurant',
      'sushi_restaurant',
      'ramen_restaurant',
    ],
    'Cafes & Desserts': [
      'cafe',
      'coffee_shop',
      'bakery',
      'dessert_restaurant',
      'dessert_shop',
      'ice_cream_shop',
      'tea_house',
    ],
    'Bars & Pubs': [
      'bar',
      'pub',
      'wine_bar',
    ],
  };

  // Initial location setup
  useEffect(() => {
    let mounted = true;

    const initializeSearch = async () => {
      if (!mounted) return;
      setLoading(true);

      requestLocationPermission(
        async position => {
          if (!mounted) return;

          try {
            // First set the location
            setLocation(position);

            // Then perform the search with the new location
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
                    center: position,
                    radius: 5000,
                  },
                },
                includedTypes: ['restaurant'],
                maxResultCount: 20,
              }),
            });

            const data = await response.json();

            if (!mounted) return;

            if (data.places && data.places.length > 0) {
              processResults(data.places, position);
            } else {
              setRestaurants([]);
            }
          } catch (error) {
            console.error('Error during initialization:', error);
            if (mounted) setRestaurants([]);
          } finally {
            if (mounted) setLoading(false);
          }
        },
        () => {
          if (mounted) {
            setLoading(false);
            setRestaurants([]);
          }
        },
      );
    };

    initializeSearch();

    return () => {
      mounted = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Use useCallback for performSearch
  const performNearbySearch = async (searchParams: {
    location: { latitude: number; longitude: number };
    radius: number;
    categories: Set<string>;
  }) => {
    const response = await fetch(`https://places.googleapis.com/v1/places:searchNearby?key=${API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': API_KEY,
        'X-Goog-FieldMask':
          'places.id,places.name,places.displayName,places.photos,places.formattedAddress,places.priceRange,places.rating,places.types,places.location',
      },
      body: JSON.stringify({
        locationRestriction: {
          circle: {
            center: searchParams.location,
            radius: searchParams.radius,
          },
        },
        includedTypes: searchParams.categories.size > 0 
          ? Array.from(searchParams.categories)
          : ['restaurant'],
        maxResultCount: 20,
      }),
    });
    return response.json();
  };

  const performSearch = useCallback(
    async (
      categoryOverride?: string | null,
      searchQueryOverride?: string,
      categoriesOverride?: Set<string>
    ) => {
      if (!location) {
        console.log('Search skipped: No location available.');
        setLoading(false);
        setRestaurants([]);
        return;
      }

      setLoading(true);

      try {
        const categoriesToUse = categoriesOverride || selectedCategories;
        const queryToUse = searchQueryOverride !== undefined ? searchQueryOverride : searchQuery;

        if (queryToUse.trim()) {
          // Text search
          const endpoint = 'https://places.googleapis.com/v1/places:searchText';
          let formattedQuery = queryToUse.trim().toLowerCase();

          // Add all selected categories to the search query
          if (categoriesToUse.size > 0) {
            const categoryNames = [...categoriesToUse].map(cat => 
              cat.split('_')
                .filter(word => word !== 'restaurant')
                .join(' ')
            ).join(' or ');
            formattedQuery = `${formattedQuery} ${categoryNames}`;
          } else {
            formattedQuery = `${formattedQuery} restaurant`;
          }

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
              includedType: 'restaurant',
            }),
          });

          const data = await response.json();
          if (!data.places || data.places.length === 0) {
            setRestaurants([]);
            return;
          }
          processResults(data.places, location);
        } else {
          // Nearby search with radius expansion
          let data = await performNearbySearch({
            location,
            radius: 5000,
            categories: categoriesToUse
          });

          // If less than 5 results, try with larger radius
          if (!data.places || data.places.length < 5) {
            console.log('Insufficient results, expanding search radius...');
            data = await performNearbySearch({
              location,
              radius: 20000,
              categories: categoriesToUse
            });
          }

          if (!data.places || data.places.length === 0) {
            setRestaurants([]);
            return;
          }
          processResults(data.places, location);
        }
      } catch (error) {
        console.error('Search API error:', error);
        setRestaurants([]);
      } finally {
        setLoading(false);
      }
    },
    [location, selectedCategories, searchQuery],
  );

  // Effect to handle refresh parameter
  useEffect(() => {
    if (route.params?.refresh) {
      console.log('Refresh parameter detected, performing search...');
      performSearch();
      // Reset the param to avoid re-triggering on focus without new navigation
      navigation.setParams({refresh: undefined});
    }
  }, [route.params?.refresh, performSearch, navigation]);

  // Modified onRefresh to refetch location first
  const onRefresh = useCallback(() => {
    console.log('Pull-to-refresh triggered.');
    setRefreshing(true);

    // Get fresh location before performing search
    requestLocationPermission(
      async position => {
        setLocation(position);
        await performSearch();
        setRefreshing(false);
      },
      () => {
        setRefreshing(false);
        setRestaurants([]);
      },
    );
  }, [performSearch]);

  const handleSearch = () => {
    console.log(`Manual search triggered with query: "${searchQuery}"`);
    performSearch();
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
          price_range: '', // This is kept for backward compatibility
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
      // Toggle direction if same option is selected
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      // Set to ascending if new option is selected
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

  const handleFilterPress = () => {
    setTempSelectedCategories(new Set(selectedCategories));
    setShowFilterModal(true);
  };

  const handleCategorySelect = (category: string) => {
    setTempSelectedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(category)) {
        newSet.delete(category);
      } else {
        newSet.add(category);
      }
      return newSet;
    });
  };

  const handleApplyFilter = () => {
    const isDifferent = ![...selectedCategories].every(cat => tempSelectedCategories.has(cat)) ||
      ![...tempSelectedCategories].every(cat => selectedCategories.has(cat));
    
    if (isDifferent) {
      setSelectedCategories(new Set(tempSelectedCategories));
      performSearch(undefined, undefined, tempSelectedCategories);
    }
    setShowFilterModal(false);
  };

  const handleClearFilter = () => {
    if (selectedCategories.size > 0) {
      setSelectedCategories(new Set());
      setTempSelectedCategories(new Set());
      performSearch(undefined, undefined, new Set());
    }
    setShowFilterModal(false);
  };

  const formatCategoryName = (category: string) => {
    return category
      .split('_')
      .filter(word => word !== 'restaurant')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    performSearch(undefined, '');
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search for a spot..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
          />
          {searchQuery?.length > 0 && (
            <TouchableOpacity
              onPress={handleClearSearch}
              style={styles.clearButton}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>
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

              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleFilterPress}>
                <Ionicons name="options" size={20} color="#333" />
                <Text style={styles.actionButtonText}>
                  Filter {selectedCategories.size > 0 ? `(${selectedCategories.size})` : ''}
                </Text>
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

      <Modal
        visible={showFilterModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowFilterModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.filterModalContent}>
            <View style={styles.filterModalHeader}>
              <Text style={styles.filterModalTitle}>Select Category</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowFilterModal(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.categoryScrollView}
              contentContainerStyle={styles.categoryScrollContent}>
              {Object.entries(categoryGroups).map(([groupName, categories]) => (
                <View key={groupName} style={styles.categoryGroup}>
                  <Text style={styles.categoryGroupTitle}>{groupName}</Text>
                  <View style={styles.categoryContainer}>
                    {categories.map((category) => (
                      <TouchableOpacity
                        key={category}
                        style={[
                          styles.categoryChip,
                          tempSelectedCategories.has(category) &&
                            styles.selectedCategoryChip,
                        ]}
                        onPress={() => handleCategorySelect(category)}>
                        <Text
                          style={[
                            styles.categoryChipText,
                            tempSelectedCategories.has(category) &&
                              styles.selectedCategoryChipText,
                          ]}>
                          {formatCategoryName(category)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={styles.filterModalButtons}>
              <TouchableOpacity
                style={[styles.filterModalButton, styles.clearButton]}
                onPress={handleClearFilter}>
                <Text style={styles.clearButtonText}>Clear</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterModalButton, styles.applyButton]}
                onPress={handleApplyFilter}>
                <Text style={styles.applyButtonText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  searchContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    alignItems: 'center',
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    marginRight: 8,
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    height: 40,
    paddingHorizontal: 16,
    paddingRight: 40,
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
  filterModalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    width: '90%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  filterModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  filterModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  categoryScrollView: {
    maxHeight: 400,
    marginBottom: 16,
  },
  categoryScrollContent: {
    flexGrow: 1,
  },
  categoryGroup: {
    marginBottom: 16,
  },
  categoryGroupTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'flex-start',
  },
  categoryChip: {
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  selectedCategoryChip: {
    backgroundColor: '#FF6B00',
    borderColor: '#FF6B00',
  },
  categoryChipText: {
    color: '#333',
    fontSize: 14,
    fontWeight: '500',
  },
  selectedCategoryChipText: {
    color: '#fff',
  },
  filterModalButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  filterModalButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  clearButton: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearButtonText: {
    color: '#666',
    fontWeight: '500',
  },
  applyButton: {
    backgroundColor: '#FF6B00',
  },
  applyButtonText: {
    color: '#fff',
    fontWeight: '500',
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

export default SearchScreen;
