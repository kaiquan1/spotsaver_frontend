import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ToastAndroid,
  Platform,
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
import apiService from '../services/api';

// Define type for spots coming from the backend
interface BackendSpot {
  google_id: string;
  name: string;
}

const showToast = (message: string) => {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT);
  } else {
    Alert.alert('Success', message);
  }
};

const DeleteSpotModal = ({
  visible,
  onClose,
  onConfirm,
  spotName,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  spotName: string;
}) => {
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}>
        <View
          style={styles.modalContent}
          onStartShouldSetResponder={() => true}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Remove Spot</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <View style={styles.deleteConfirmTextContainer}>
            <Text style={styles.deleteConfirmText}>
              Are you sure you want to remove
            </Text>
            <Text style={styles.deleteConfirmText}>
              "{spotName}"?
            </Text>
            <Text style={styles.deleteConfirmText}>
              This spot will be removed from this collection.
            </Text>
          </View>
          <View style={styles.deleteButtonsRow}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteButton} onPress={onConfirm}>
              <Text style={styles.deleteButtonText}>Remove</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

type CollectionSpotScreenRouteProp = RouteProp<
  RootStackParamList,
  'CollectionSpot'
>;

const CollectionSpotScreen = () => {
  const route = useRoute<CollectionSpotScreenRouteProp>();
  const navigation = useNavigation();
  const {collectionId, collectionName} = route.params;
  const [spots, setSpots] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedSpot, setSelectedSpot] = useState<Restaurant | null>(null);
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
  const [filteredSpots, setFilteredSpots] = useState<Restaurant[]>([]);

  const fetchSpotDetails = async (
    googleId: string,
    userLocation: {latitude: number; longitude: number},
  ) => {
    try {
      const endpoint = `https://places.googleapis.com/v1/places/${googleId}?key=${API_KEY}`;
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-FieldMask':
            'id,displayName,photos,formattedAddress,priceRange,rating,types,location',
          'X-Goog-Api-Key': API_KEY,
        },
      });
      const place = await response.json();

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
      if (place.photos?.[0]?.name) {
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
    } catch (error) {
      console.error(`Error fetching spot details for ${googleId}:`, error);
      return null;
    }
  };

  const fetchCollectionSpots = useCallback(
    async (userLocation: {latitude: number; longitude: number}) => {
      console.log('Starting to fetch collection spots...');
      setLoading(true);
      try {
        const response = await apiService.getCollectionSpots(collectionId);
        console.log('Collection spots API response:', response.data);
        // Type the response data
        const backendSpots: BackendSpot[] = response.data;
        const spotPromises = backendSpots.map(spot =>
          fetchSpotDetails(spot.google_id, userLocation),
        );
        const spotDetails = await Promise.all(spotPromises);
        console.log('Processed spot details:', spotDetails);
        setSpots(spotDetails.filter(spot => spot !== null) as Restaurant[]);
      } catch (error) {
        console.error('Error fetching collection spots:', error);
      } finally {
        console.log('Finished fetching collection spots');
        setLoading(false);
      }
    },
    [collectionId],
  );

  useEffect(() => {
    console.log('Initial useEffect triggered');
    requestLocationPermission(
      position => {
        console.log('Location permission granted:', position);
        setLocation(position);
        fetchCollectionSpots(position);
      },
      () => {
        console.log('Location permission denied');
        setLoading(false);
        setSpots([]);
      },
    );
  }, [fetchCollectionSpots]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    if (location) {
      fetchCollectionSpots(location).finally(() => {
        setRefreshing(false);
      });
    } else {
      setRefreshing(false);
    }
  }, [location, fetchCollectionSpots]);

  const handleDeleteSpot = (spot: Restaurant) => {
    setSelectedSpot(spot);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedSpot) {
      return;
    }

    try {
      await apiService.removeSpotFromCollection(collectionId, selectedSpot.id);
      setSpots(prevSpots =>
        prevSpots.filter(spot => spot.id !== selectedSpot.id),
      );
      showToast('Spot removed successfully');
    } catch (error) {
      console.error('Error removing spot from collection:', error);
      Alert.alert('Error', 'Failed to remove spot from collection');
    } finally {
      setShowDeleteModal(false);
      setSelectedSpot(null);
    }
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

  const sortSpots = useCallback(() => {
    console.log('Sorting spots...', { sortBy, sortDirection });
    const spotsToSort = [...(filteredSpots.length > 0 ? filteredSpots : spots)];
    console.log('Spots to sort:', spotsToSort.length);
    
    let sortedSpots = [...spotsToSort];
    switch (sortBy) {
      case 'rating':
        sortedSpots.sort((a, b) => {
          const ratingA = Number(a.rating);
          const ratingB = Number(b.rating);
          return sortDirection === 'asc' ? ratingA - ratingB : ratingB - ratingA;
        });
        break;
      case 'price':
        sortedSpots.sort((a, b) => {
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
        sortedSpots.sort((a, b) => {
          const distanceA = Number(a.distance);
          const distanceB = Number(b.distance);
          return sortDirection === 'asc' ? distanceA - distanceB : distanceB - distanceA;
        });
        break;
    }
    console.log('Finished sorting spots');
    
    // Only update state if the order has actually changed
    const currentSpots = filteredSpots.length > 0 ? filteredSpots : spots;
    const hasChanged = sortedSpots.some((spot, index) => spot.id !== currentSpots[index]?.id);
    
    if (hasChanged) {
      if (filteredSpots.length > 0) {
        setFilteredSpots(sortedSpots);
      } else {
        setSpots(sortedSpots);
      }
    }
  }, [sortBy, sortDirection, spots, filteredSpots]);

  useEffect(() => {
    console.log('Sort effect triggered', { loading, spotsLength: spots.length });
    if (!loading && spots.length > 0) {
      sortSpots();
    }
  }, [sortSpots, loading, spots.length]);

  const handleFilterPress = () => {
    console.log('Opening filter modal');
    setTempSelectedCategories(new Set(selectedCategories));
    setShowFilterModal(true);
  };

  const handleCategorySelect = (category: string) => {
    console.log('Category selected:', category);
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
    console.log('Applying filters...', { 
      selectedCategories: Array.from(selectedCategories),
      tempSelectedCategories: Array.from(tempSelectedCategories)
    });
    
    const isDifferent = ![...selectedCategories].every(cat => tempSelectedCategories.has(cat)) ||
      ![...tempSelectedCategories].every(cat => selectedCategories.has(cat));
    
    if (isDifferent) {
      setSelectedCategories(new Set(tempSelectedCategories));
      if (tempSelectedCategories.size === 0) {
        console.log('Clearing filtered spots');
        setFilteredSpots([]);
      } else {
        const filtered = spots.filter(spot => 
          spot.categories.some(category => 
            tempSelectedCategories.has(category.toLowerCase().replace(/\s+/g, '_'))
          )
        );
        console.log('Filtered spots:', filtered.length);
        setFilteredSpots(filtered);
      }
    }
    setShowFilterModal(false);
  };

  const handleClearFilter = () => {
    console.log('Clearing filters');
    if (selectedCategories.size > 0) {
      setSelectedCategories(new Set());
      setTempSelectedCategories(new Set());
      setFilteredSpots([]);
    }
    setShowFilterModal(false);
  };

  const formatCategoryName = (category: string) => {
    // First convert to lowercase and replace spaces with underscores
    const formatted = category.toLowerCase().replace(/\s+/g, '_');
    // Split by underscore
    const words = formatted.split('_');
    
    // If the only word is 'restaurant', return it capitalized
    if (words.length === 1 && words[0] === 'restaurant') {
      return 'Restaurant';
    }
    
    // Otherwise, remove 'restaurant' and any empty strings
    const filteredWords = words.filter(word => word !== 'restaurant' && word !== '');
    // Capitalize first letter of each word and join with spaces
    return filteredWords.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  };

  const getCategoryGroups = (categories: string[]) => {
    const groups: { [key: string]: string[] } = {
      'Cuisine Type': [],
      'Dietary Preferences': [],
      'Restaurant Type': [],
      'Specialty': [],
      'Cafes & Desserts': [],
      'Bars & Pubs': [],
    };

    categories.forEach(category => {
      const formattedCategory = category.toLowerCase().replace(/\s+/g, '_');
      if (formattedCategory.includes('vegan') || formattedCategory.includes('vegetarian')) {
        groups['Dietary Preferences'].push(category);
      } else if (formattedCategory.includes('cafe') || formattedCategory.includes('coffee') || 
                formattedCategory.includes('bakery') || formattedCategory.includes('dessert') || 
                formattedCategory.includes('ice_cream') || formattedCategory.includes('tea')) {
        groups['Cafes & Desserts'].push(category);
      } else if (formattedCategory.includes('bar') || formattedCategory.includes('pub') || 
                formattedCategory.includes('wine')) {
        groups['Bars & Pubs'].push(category);
      } else if (formattedCategory.includes('pizza') || formattedCategory.includes('hamburger') || 
                formattedCategory.includes('sushi') || formattedCategory.includes('ramen')) {
        groups['Specialty'].push(category);
      } else if (formattedCategory.includes('fine_dining') || formattedCategory.includes('fast_food') || 
                formattedCategory.includes('buffet') || formattedCategory.includes('breakfast') || 
                formattedCategory.includes('brunch') || formattedCategory.includes('barbecue') || 
                formattedCategory.includes('seafood') || formattedCategory.includes('steak')) {
        groups['Restaurant Type'].push(category);
      } else {
        groups['Cuisine Type'].push(category);
      }
    });

    // Sort categories within each group
    Object.keys(groups).forEach(key => {
      groups[key].sort((a, b) => a.localeCompare(b));
    });

    // Remove empty groups
    return Object.fromEntries(
      Object.entries(groups).filter(([_, categories]) => categories.length > 0)
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{collectionName}</Text>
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

            {(filteredSpots.length > 0 ? filteredSpots : spots).length === 0 ? (
              <View style={styles.noResultsContainer}>
                <Text style={styles.noResultsText}>
                  {filteredSpots.length === 0 && selectedCategories.size > 0
                    ? 'No matching spots found'
                    : 'No spots in this collection'}
                </Text>
                <Text style={styles.noResultsSubtext}>
                  {filteredSpots.length === 0 && selectedCategories.size > 0
                    ? 'Try adjusting your filters'
                    : 'Add spots to your collection to see them here'}
                </Text>
              </View>
            ) : (
              (filteredSpots.length > 0 ? filteredSpots : spots).map(spot => (
                <SpotCardVertical
                  key={spot.id}
                  restaurant={spot}
                  onDelete={() => handleDeleteSpot(spot)}
                />
              ))
            )}
          </ScrollView>
        )}

        <DeleteSpotModal
          visible={showDeleteModal}
          onClose={() => {
            setShowDeleteModal(false);
            setSelectedSpot(null);
          }}
          onConfirm={handleDeleteConfirm}
          spotName={selectedSpot?.name || ''}
        />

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
                {Object.entries(getCategoryGroups(Array.from(new Set(spots.flatMap(spot => spot.categories))))).map(([groupName, categories]) => (
                  <View key={groupName} style={styles.categoryGroup}>
                    <Text style={styles.categoryGroupTitle}>{groupName}</Text>
                    <View style={styles.categoryContainer}>
                      {categories.map((category) => (
                        <TouchableOpacity
                          key={category}
                          style={[
                            styles.categoryChip,
                            tempSelectedCategories.has(category.toLowerCase().replace(/\s+/g, '_')) &&
                              styles.selectedCategoryChip,
                          ]}
                          onPress={() => handleCategorySelect(category.toLowerCase().replace(/\s+/g, '_'))}>
                          <Text
                            style={[
                              styles.categoryChipText,
                              tempSelectedCategories.has(category.toLowerCase().replace(/\s+/g, '_')) &&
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
      </LinearGradient>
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
  scrollContent: {
    paddingVertical: 8,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    width: '90%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 8,
  },
  deleteConfirmTextContainer: {
    marginBottom: 24,
  },
  deleteConfirmText: {
    fontSize: 16,
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  deleteButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  cancelButtonText: {
    color: '#333',
    fontSize: 16,
    fontWeight: 'bold',
  },
  deleteButton: {
    flex: 1,
    backgroundColor: '#DC3545',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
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
});

export default CollectionSpotScreen;
